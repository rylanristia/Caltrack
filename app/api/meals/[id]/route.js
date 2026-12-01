import { get, run, ok, bad, body, tx, listMeals, cleanItems } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const PUT = withUser(async (req, { params }, user) => {
  const id = +(await params).id;
  if (!get('SELECT id FROM meals WHERE id = ? AND user_id = ?', id, user.id)) return bad('Meal tidak ditemukan');
  const b = await body(req);
  const items = cleanItems(b.items);
  if (!b.name?.trim()) return bad('Nama meal wajib diisi');
  if (!items) return bad('Tambahkan minimal 1 bahan makanan');
  tx(() => {
    run('UPDATE meals SET name = ?, notes = ? WHERE id = ?', b.name.trim(), b.notes || '', id);
    run('DELETE FROM meal_items WHERE meal_id = ?', id);
    for (const i of items) run('INSERT INTO meal_items (meal_id, food_id, qty) VALUES (?,?,?)', id, i.food_id, i.qty);
  });
  return ok(listMeals(user.id, id)[0]);
});

export const DELETE = withUser(async (req, { params }, user) => {
  run('DELETE FROM meals WHERE id = ? AND user_id = ?', +(await params).id, user.id);
  return ok();
});
