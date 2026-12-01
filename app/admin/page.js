import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';
import AdminView from '@/components/AdminView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Admin — CalTrack' };

export default async function AdminPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/admin');
  if (user.role !== 'admin') redirect('/');
  return <AdminView />;
}
