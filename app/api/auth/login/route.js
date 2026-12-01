import { get, ok, body } from '@/lib/server';
import { verifyPassword, dummyVerify, startSession, clientIp, isLimited, hit, clearHits } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const MAX_FAILS = 10;
const WINDOW = 15 * 60e3;

export async function POST(req) {
  const b = await body(req);
  const username = String(b.username ?? '').trim();
  const password = String(b.password ?? '');

  const key = `login:${clientIp(req)}:${username.toLowerCase()}`;
  if (isLimited(key, MAX_FAILS)) {
    return Response.json({ error: 'Terlalu banyak percobaan gagal, coba lagi 15 menit lagi' }, { status: 429 });
  }

  const user = username && get('SELECT id, username, password_hash FROM users WHERE username = ?', username);
  const valid = user ? await verifyPassword(password, user.password_hash) : await dummyVerify(password);
  if (!valid) {
    hit(key, WINDOW);
    return Response.json({ error: 'Username atau password salah' }, { status: 401 });
  }

  clearHits(key);
  await startSession(req, user.id);
  return ok({ id: user.id, username: user.username });
}
