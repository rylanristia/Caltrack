import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import AuthForm from '@/components/AuthForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Masuk — CalTrack' };

export default async function LoginPage() {
  if (await currentUser()) redirect('/');
  return <Suspense><AuthForm mode="login" /></Suspense>;
}
