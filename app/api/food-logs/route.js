import { all, run, num, isDate, ok, bad, body } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';
const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];

export const GET = withUser((req, ctx, user) => {
  const date = req.nextUrl.searchParams.get('date');
  if (!isDate(date)) return bad('Tanggal tidak valid');
  return ok(all('SELECT * FROM food_logs WHERE user_id = ? AND date = ? ORDER BY id', user.id, date));
});

export const POST = withUser(async (req, ctx, user) => {
  const b = await body(req);
  if (!isDate(b.date) || !b.name?.trim()) return bad('Data tidak lengkap');
  const qty = num(b.qty, 1) || 1;
  run('INSERT INTO food_logs (user_id, date, meal, name, qty, calories, protein, carbs, fat) VALUES (?,?,?,?,?,?,?,?,?)',
    user.id, b.date, MEALS.includes(b.meal) ? b.meal : 'snack', b.name.trim(), qty,
    num(b.calories) * qty, num(b.protein) * qty, num(b.carbs) * qty, num(b.fat) * qty);
  return ok();
});
