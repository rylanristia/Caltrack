import { all, get, run, num, numOrNull, isDate, ok, bad, body, latestWeight, getProfile } from '@/lib/server';
import { withUser } from '@/lib/auth';
import { ACTIVITY, estimateWorkout } from '@/lib/exercise';

export const dynamic = 'force-dynamic';

export const GET = withUser((req, ctx, user) => {
  const date = req.nextUrl.searchParams.get('date');
  if (!isDate(date)) return bad('Tanggal tidak valid');
  return ok(all('SELECT * FROM workout_logs WHERE user_id = ? AND date = ? ORDER BY id', user.id, date));
});

// Body weight used for the estimate: latest weigh-in, else the profile's start weight
const bodyWeight = uid => latestWeight(uid) ?? getProfile(uid).start_weight ?? 0;

export const POST = withUser(async (req, ctx, user) => {
  const b = await body(req);
  if (!isDate(b.date) || !b.name?.trim()) return bad('Data tidak lengkap');
  const duration = numOrNull(b.duration_min);
  const sets = numOrNull(b.sets);
  if ((duration !== null && (duration < 0 || duration > 1440)) || (sets !== null && (sets < 0 || sets > 100))) {
    return bad('Durasi/set tidak valid');
  }

  // Only link to the user's own plan items
  const planId = numOrNull(b.plan_item_id);
  const plan = planId ? get('SELECT id, category FROM plan_items WHERE id = ? AND user_id = ?', planId, user.id) : null;

  // Calories: an explicit number (from a watch etc.) wins; empty → MET estimate
  const manual = numOrNull(b.calories_burned);
  if (manual !== null && (manual < 0 || manual > 5000)) return bad('Kalori terbakar harus 0–5000 kkal');
  const est = estimateWorkout({
    name: b.name, category: plan?.category ?? b.category,
    activity: ACTIVITY[b.activity] ? b.activity : null, duration_min: duration, sets,
  }, bodyWeight(user.id));
  const auto = manual === null;

  run(`INSERT INTO workout_logs (user_id, date, plan_item_id, name, sets, reps, weight_kg, duration_min, calories_burned, activity, met, burn_auto)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
    user.id, b.date, plan?.id ?? null, b.name.trim(), sets, b.reps || null,
    numOrNull(b.weight_kg), duration, auto ? est.kcal : num(manual), est.key, est.met, auto ? 1 : 0);
  return ok({ calories_burned: auto ? est.kcal : manual, auto, ...est });
});
