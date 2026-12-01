'use client';
import { createContext, useContext } from 'react';

// The logged-in user ({ id, username, role } or null), provided by the root layout.
// Only used to show/hide UI; the API enforces permissions on its own.
const UserCtx = createContext(null);

export function UserProvider({ user, children }) {
  return <UserCtx.Provider value={user}>{children}</UserCtx.Provider>;
}

export const useUser = () => useContext(UserCtx);
export const useIsAdmin = () => useContext(UserCtx)?.role === 'admin';
