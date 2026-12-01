import { cookies } from 'next/headers';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { get, run, getProfile, isProfileComplete } from './server';
import { SESSION_COOKIE } from './session-cookie';

const scrypt = promisify(scryptCb);
const SESSION_DAYS = 30;

export const USERNAME_RE = /^[a-zA-Z0-9_.]{3,32}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 200;

// --- Passwords: scrypt with a random salt, stored as "scrypt$salt$key" (base64) ---
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(password, stored) {
  const [alg, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length);
  return timingSafeEqual(actual, expected);
}

// Checked when the username doesn't exist, so a failed login takes the same
// time either way (doesn't reveal which usernames exist).
let dummy;
export async function dummyVerify(password) {
  dummy ??= await hashPassword('not-a-real-password');
  await verifyPassword(password, dummy);
  return false;
}

// --- Sessions: random token in an httpOnly cookie; only its sha256 is stored ---
const sha256 = t => createHash('sha256').update(t).digest('hex');
const isHttps = req => req.nextUrl.protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';

export async function startSession(req, userId) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  run('DELETE FROM sessions WHERE expires_at < ?', now); // housekeeping
  run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
    sha256(token), userId, now + SESSION_DAYS * 864e5);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: 'lax', secure: isHttps(req), path: '/', maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) run('DELETE FROM sessions WHERE token_hash = ?', sha256(token));
  jar.delete(SESSION_COOKIE);
}

/** Log a user out everywhere, optionally keeping the current browser's session. */
export async function endUserSessions(userId, { keepCurrent = false } = {}) {
  const token = keepCurrent && (await cookies()).get(SESSION_COOKIE)?.value;
  run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', userId, token ? sha256(token) : '');
}

/** The logged-in user ({ id, username, role, profile_complete }) or null. */
export async function currentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const user = get(`SELECT u.id, u.username, u.role FROM sessions s JOIN users u ON u.id = s.user_id
                    WHERE s.token_hash = ? AND s.expires_at > ?`, sha256(token), Date.now());
  return user ? { ...user, profile_complete: isProfileComplete(getProfile(user.id)) } : null;
}

/** Wrap a route handler: 401 unless logged in, otherwise handler(req, ctx, user). */
export function withUser(handler) {
  return async (req, ctx) => {
    const user = await currentUser();
    if (!user) return Response.json({ error: 'Sesi habis, silakan login lagi' }, { status: 401 });
    return handler(req, ctx, user);
  };
}

/** Like withUser, but only for admins (403 otherwise). */
export function withAdmin(handler) {
  return withUser((req, ctx, user) => (user.role === 'admin'
    ? handler(req, ctx, user)
    : Response.json({ error: 'Hanya admin yang boleh melakukan ini' }, { status: 403 })));
}

// --- Simple in-memory rate limit (fine for a single instance) ---
const buckets = (globalThis.__caltrackRate ??= new Map());

export function clientIp(req) {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'local';
}

const live = key => { const b = buckets.get(key); return b && b.reset > Date.now() ? b : null; };

/** True when key already reached max hits in the current window. */
export const isLimited = (key, max) => (live(key)?.n ?? 0) >= max;

/** Count one hit for key (window starts at the first hit). */
export function hit(key, windowMs) {
  const now = Date.now();
  if (buckets.size > 10000) for (const [k, b] of buckets) if (b.reset < now) buckets.delete(k);
  const b = live(key);
  if (b) b.n++;
  else buckets.set(key, { n: 1, reset: now + windowMs });
}

export const clearHits = key => buckets.delete(key);
