import { all, get, run, num, numOrNull, isDate, ok, bad, body } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = withUser((req, ctx, user) => {
  const date = req.nextUrl.searchParams.get('date');
  if (!isDate(date)) return bad('Tanggal tidak valid');
  return ok(all('SELECT * FROM workout_logs WHERE user_id = ? AND date = ? ORDER BY id', user.id, date));
});

export const POST = withUser(async (req, ctx, user) => {
  const b = await body(req);
  if (!isDate(b.date) || !b.name?.trim()) return bad('Data tidak lengkap');
  // Only link to the user's own plan items
  const planId = numOrNull(b.plan_item_id);
  const linked = planId && get('SELECT id FROM plan_items WHERE id = ? AND user_id = ?', planId, user.id) ? planId : null;
  run('INSERT INTO workout_logs (user_id, date, plan_item_id, name, sets, reps, weight_kg, duration_min, calories_burned) VALUES (?,?,?,?,?,?,?,?,?)',
    user.id, b.date, linked, b.name.trim(), numOrNull(b.sets), b.reps || null,
    numOrNull(b.weight_kg), numOrNull(b.duration_min), num(b.calories_burned));
  return ok();
});
