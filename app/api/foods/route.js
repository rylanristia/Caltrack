import { all, get, run, num, ok, bad, body, foodCat } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Master presets: one shared list. Every user can read, add and edit; only admins delete.
export const GET = withUser(() => ok(all('SELECT * FROM foods ORDER BY name COLLATE NOCASE')));

export const POST = withUser(async req => {
  const b = await body(req);
  if (!b.name?.trim()) return bad('Nama wajib diisi');
  const r = run('INSERT INTO foods (name, serving, calories, protein, carbs, fat, category) VALUES (?,?,?,?,?,?,?)',
    b.name.trim(), b.serving?.trim() || '1 porsi', num(b.calories), num(b.protein), num(b.carbs), num(b.fat), foodCat(b.category));
  return ok(get('SELECT * FROM foods WHERE id = ?', r.lastInsertRowid));
});
