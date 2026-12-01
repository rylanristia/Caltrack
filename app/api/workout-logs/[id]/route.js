import { run, ok } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const DELETE = withUser(async (req, { params }, user) => {
  const { id } = await params;
  run('DELETE FROM workout_logs WHERE id = ? AND user_id = ?', +id, user.id);
  return ok();
});
