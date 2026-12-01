import { get, run, ok, bad, body, tx } from '@/lib/server';
import { setupUser } from '@/lib/db';
import { USERNAME_RE, PASSWORD_MIN, PASSWORD_MAX, hashPassword, startSession, clientIp, isLimited, hit } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  const ipKey = 'register:' + clientIp(req);
  if (isLimited(ipKey, 10)) return Response.json({ error: 'Terlalu banyak pendaftaran, coba lagi nanti' }, { status: 429 });

  const b = await body(req);
  const username = String(b.username ?? '').trim();
  const password = String(b.password ?? '');
  if (!USERNAME_RE.test(username)) return bad('Username 3–32 karakter: huruf, angka, titik atau garis bawah');
  if (password.length < PASSWORD_MIN) return bad(`Password minimal ${PASSWORD_MIN} karakter`);
  if (password.length > PASSWORD_MAX) return bad('Password terlalu panjang');
  if (get('SELECT 1 FROM users WHERE username = ?', username)) return bad('Username sudah dipakai');

  const hash = await hashPassword(password);
  let userId;
  try {
    userId = tx(() => {
      const first = get('SELECT COUNT(*) c FROM users').c === 0;
      // The first account becomes admin and adopts data created before accounts existed
      const id = Number(run('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)',
        username, hash, first ? 'admin' : 'user').lastInsertRowid);
      setupUser(id, { claimLegacy: first });
      return id;
    });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) return bad('Username sudah dipakai');
    throw e;
  }
  hit(ipKey, 60 * 60e3); // max 10 new accounts per IP per hour

  await startSession(req, userId);
  return ok({ id: userId, username });
}
