import { all, run, num, isDate, ok, bad, body } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Water drunk on ?date (newest first) + the day's total in ml
export const GET = withUser((req, ctx, user) => {
  const date = req.nextUrl.searchParams.get('date');
  if (!isDate(date)) return bad('Tanggal tidak valid');
  const logs = all('SELECT id, date, ml, created_at FROM water_logs WHERE user_id = ? AND date = ? ORDER BY id DESC', user.id, date);
  return ok({ logs, total: Math.round(logs.reduce((a, l) => a + l.ml, 0)) });
});

export const POST = withUser(async (req, ctx, user) => {
  const b = await body(req);
  const ml = num(b.ml);
  if (!isDate(b.date)) return bad('Tanggal tidak valid');
  if (!(ml >= 10 && ml <= 5000)) return bad('Jumlah air harus 10–5000 ml');
  run('INSERT INTO water_logs (user_id, date, ml) VALUES (?, ?, ?)', user.id, b.date, Math.round(ml));
  return ok();
});
