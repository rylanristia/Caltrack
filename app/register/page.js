import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Daftar — CalTrack' };

export default async function RegisterPage() {
  if (await currentUser()) redirect('/');
  return <Suspense><AuthForm mode="register" /></Suspense>;
}
