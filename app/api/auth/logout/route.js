import { ok } from '@/lib/server';
import { endSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  await endSession();
  return ok();
}
