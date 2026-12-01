'use client';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useUser } from '@/components/UserContext';

// Until a logged-in user has filled in their profile, every page sends them to
// /profile (targets, BMI, etc. can't be computed without it).
const ALLOWED = ['/profile', '/login', '/register'];

export default function ProfileGate({ children }) {
  const user = useUser();
  const path = usePathname();
  const router = useRouter();
  const blocked = !!user && !user.profile_complete && !ALLOWED.includes(path);

  useEffect(() => { if (blocked) router.replace('/profile'); }, [blocked, router]);

  return blocked ? null : children;
}
