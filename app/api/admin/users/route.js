import { all, ok } from '@/lib/server';
import { withAdmin } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// All accounts with a little activity info. Never returns password hashes.
export const GET = withAdmin(() => ok(all(`
  SELECT u.id, u.username, u.role, u.created_at,
         (SELECT COUNT(*) FROM meals m WHERE m.user_id = u.id)                          AS meals,
         (SELECT COUNT(DISTINCT date) FROM food_logs l WHERE l.user_id = u.id)          AS log_days,
         (SELECT MAX(date) FROM food_logs l WHERE l.user_id = u.id)                     AS last_log,
         (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > ?) AS sessions
  FROM users u ORDER BY u.id`, Date.now())));
