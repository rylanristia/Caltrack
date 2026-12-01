import { all, get, run, num, ok, bad, body, foodCat } from '@/lib/server';
import { withUser, withAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Master presets are shared: any user may edit (applies to everyone and every meal using it),
// only admins may delete.
export const PUT = withUser(async (req, { params }) => {
  const id = +(await params).id;
  const b = await body(req);
  if (!b.name?.trim()) return bad('Nama wajib diisi');
  const r = run('UPDATE foods SET name=?, serving=?, calories=?, protein=?, carbs=?, fat=?, category=? WHERE id=?',
    b.name.trim(), b.serving?.trim() || '1 porsi', num(b.calories), num(b.protein), num(b.carbs), num(b.fat), foodCat(b.category), id);
  if (!r.changes) return bad('Preset tidak ditemukan');
  return ok(get('SELECT * FROM foods WHERE id = ?', id));
});

export const DELETE = withAdmin(async (req, { params }, user) => {
  const id = +(await params).id;
  // Blocked while any meal (of any user) uses it. Only the user's own meal names are shown.
  const usedIn = all('SELECT DISTINCT m.id, m.name, m.user_id FROM meal_items mi JOIN meals m ON m.id = mi.meal_id WHERE mi.food_id = ?', id);
  if (usedIn.length) {
    const mine = usedIn.filter(m => m.user_id === user.id).map(m => m.name);
    const others = usedIn.length - mine.length;
    const parts = [mine.length && `meal kamu: ${mine.join(', ')}`, others && `${others} meal pengguna lain`].filter(Boolean);
    return bad(`Tidak bisa dihapus, masih dipakai di ${parts.join(' dan ')}`);
  }
  run('DELETE FROM foods WHERE id = ?', id);
  return ok();
});
