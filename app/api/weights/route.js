import { all, run, isDate, ok, bad, body } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = withUser((req, ctx, user) =>
  ok(all('SELECT * FROM weights WHERE user_id = ? ORDER BY date ASC', user.id)));

export const POST = withUser(async (req, ctx, user) => {
  const { date, weight } = await body(req);
  if (!isDate(date) || !(+weight > 0)) return bad('Tanggal / berat tidak valid');
  run(`INSERT INTO weights (user_id, date, weight) VALUES (?, ?, ?)
       ON CONFLICT(user_id, date) DO UPDATE SET weight = excluded.weight`, user.id, date, +weight);
  return ok();
});
