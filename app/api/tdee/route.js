import { all, isDate, ok } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const KCAL_PER_KG = 7700; // approx. energy in 1 kg of body mass change
const DAY = 864e5;
const toISO = d => d.toISOString().slice(0, 10);

// "Actual" TDEE from logged intake + real weight trend:
//   TDEE ≈ avg daily intake − (weight slope kg/day × 7700)
// Window ends yesterday (today's log is usually incomplete).
export const GET = withUser((req, ctx, user) => {
  const sp = req.nextUrl.searchParams;
  const today = isDate(sp.get('end')) ? sp.get('end') : toISO(new Date());
  const days = Math.min(90, Math.max(7, +sp.get('days') || 28));
  const endD = new Date(today + 'T00:00:00Z'); endD.setUTCDate(endD.getUTCDate() - 1);
  const startD = new Date(endD); startD.setUTCDate(startD.getUTCDate() - (days - 1));
  const start = toISO(startD), end = toISO(endD);

  const intake = all(
    'SELECT date, SUM(calories) cal FROM food_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date HAVING cal > 0 ORDER BY date',
    user.id, start, end);
  const weights = all('SELECT date, weight FROM weights WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date', user.id, start, end);

  const loggedDays = intake.length;
  const avgIntake = loggedDays ? intake.reduce((a, d) => a + d.cal, 0) / loggedDays : null;

  // Least-squares slope of weight over time (robust to daily fluctuation)
  let slopePerDay = null, spanDays = 0;
  if (weights.length >= 2) {
    const t0 = Date.parse(weights[0].date);
    const xs = weights.map(w => (Date.parse(w.date) - t0) / DAY);
    const ys = weights.map(w => w.weight);
    spanDays = xs.at(-1);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const my = ys.reduce((a, b) => a + b, 0) / ys.length;
    const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    if (sxx > 0) slopePerDay = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
  }

  const issues = [];
  if (loggedDays < 10) issues.push(`Catat makanan minimal 10 hari (baru ${loggedDays} hari).`);
  if (weights.length < 3) issues.push(`Timbang badan minimal 3 kali (baru ${weights.length} kali).`);
  else if (spanDays < 10) issues.push(`Rentang penimbangan minimal 10 hari (baru ${Math.round(spanDays)} hari).`);

  const ready = issues.length === 0 && avgIntake !== null && slopePerDay !== null;
  const tdee = ready ? Math.round(avgIntake - slopePerDay * KCAL_PER_KG) : null;
  const confidence = !ready ? null
    : loggedDays / days >= 0.8 && weights.length >= 8 ? 'tinggi'
    : loggedDays / days >= 0.6 && weights.length >= 5 ? 'sedang' : 'rendah';

  return ok({
    start, end, days, loggedDays, weighIns: weights.length,
    avgIntake: avgIntake === null ? null : Math.round(avgIntake),
    weeklyChange: slopePerDay === null ? null : +(slopePerDay * 7).toFixed(2),
    tdee, confidence, issues,
  });
});
