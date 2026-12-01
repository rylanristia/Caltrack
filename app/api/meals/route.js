import { run, ok, bad, body, tx, listMeals, cleanItems } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = withUser((req, ctx, user) => ok(listMeals(user.id)));

export const POST = withUser(async (req, ctx, user) => {
  const b = await body(req);
  const items = cleanItems(b.items);
  if (!b.name?.trim()) return bad('Nama meal wajib diisi');
  if (!items) return bad('Tambahkan minimal 1 bahan makanan');
  const id = tx(() => {
    const mealId = Number(run('INSERT INTO meals (user_id, name, notes) VALUES (?, ?, ?)', user.id, b.name.trim(), b.notes || '').lastInsertRowid);
    for (const i of items) run('INSERT INTO meal_items (meal_id, food_id, qty) VALUES (?,?,?)', mealId, i.food_id, i.qty);
    return mealId;
  });
  return ok(listMeals(user.id, id)[0]);
});
