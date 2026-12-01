import { get, run, ok, bad, body } from '@/lib/server';
import { withAdmin, hashPassword, endUserSessions, PASSWORD_MIN, PASSWORD_MAX } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Admin sets a new password for any account. That account is logged out
// everywhere (except the admin's own current browser when changing their own).
export const PUT = withAdmin(async (req, { params }, admin) => {
  const id = +(await params).id;
  const target = get('SELECT id, username FROM users WHERE id = ?', id);
  if (!target) return bad('User tidak ditemukan');

  const password = String((await body(req)).password ?? '');
  if (password.length < PASSWORD_MIN) return bad(`Password minimal ${PASSWORD_MIN} karakter`);
  if (password.length > PASSWORD_MAX) return bad('Password terlalu panjang');

  run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(password), id);
  await endUserSessions(id, { keepCurrent: id === admin.id });
  return ok({ ok: true, username: target.username });
});
