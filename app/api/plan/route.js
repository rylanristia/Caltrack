import { all, get, run, num, numOrNull, ok, bad, body } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = withUser((req, ctx, user) =>
  ok(all('SELECT * FROM plan_items WHERE user_id = ? ORDER BY day, sort, id', user.id)));

export const POST = withUser(async (req, ctx, user) => {
  const b = await body(req);
  const day = num(b.day, -1);
  if (day < 0 || day > 6 || !b.name?.trim()) return bad('Data tidak lengkap');
  const sort = (get('SELECT MAX(sort) m FROM plan_items WHERE user_id = ? AND day = ?', user.id, day)?.m ?? 0) + 1;
  run('INSERT INTO plan_items (user_id, day, name, category, sets, reps, duration_min, notes, sort) VALUES (?,?,?,?,?,?,?,?,?)',
    user.id, day, b.name.trim(), b.category || 'strength', numOrNull(b.sets), b.reps || null, numOrNull(b.duration_min), b.notes || '', sort);
  return ok();
});
