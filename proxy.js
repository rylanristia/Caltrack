import { NextResponse } from 'next/server';
import { SESSION_COOKIE } from './lib/session-cookie';

const PUBLIC = ['/login', '/register'];

// Optimistic check only: without a session cookie, pages redirect to /login.
// The real check (is the session valid?) happens in every API route (withUser).
export function proxy(req) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC.includes(pathname) || req.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = new URL('/login', req.url);
  if (pathname !== '/') url.searchParams.set('next', pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  // Pages only; skip the API, Next internals and static files
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
