import { get, run, ok, bad, tx } from '@/lib/server';
import { withAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Permanently delete a non-admin account and all of its data (incl. water logs).
// Master presets are shared, so the foods they added or edited stay.
export const DELETE = withAdmin(async (req, { params }) => {
  const id = +(await params).id;
  const target = get('SELECT id, username, role FROM users WHERE id = ?', id);
  if (!target) return bad('User tidak ditemukan');
  if (target.role === 'admin') return bad('Akun admin tidak bisa dihapus');

  // Explicit deletes (not only ON DELETE CASCADE) so it doesn't depend on how
  // older databases were migrated.
  tx(() => {
    run('DELETE FROM meal_items WHERE meal_id IN (SELECT id FROM meals WHERE user_id = ?)', id);
    for (const t of ['meals', 'food_logs', 'water_logs', 'workout_logs', 'plan_items', 'weights', 'profile', 'sessions']) {
      run(`DELETE FROM ${t} WHERE user_id = ?`, id);
    }
    run('DELETE FROM users WHERE id = ?', id);
  });
  return ok({ ok: true, username: target.username });
});
