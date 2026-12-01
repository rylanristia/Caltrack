import { run, ok, bad, body, getProfile, profileWithTargets, validateProfile } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const GET = withUser((req, ctx, user) => ok(profileWithTargets(user.id)));

export const PUT = withUser(async (req, ctx, user) => {
  // Merge onto the stored profile so partial updates (e.g. only calorie_target) are safe
  const { values: v, error } = validateProfile({ ...getProfile(user.id), ...(await body(req)) });
  if (error) return bad(error);
  run(`UPDATE profile SET name=?, sex=?, age=?, height_cm=?, start_weight=?, target_weight=?, activity=?, goal=?, calorie_target=?, water_target_ml=? WHERE user_id=?`,
    v.name, v.sex, v.age, v.height_cm, v.start_weight, v.target_weight, v.activity, v.goal, v.calorie_target, v.water_target_ml, user.id);
  return ok(profileWithTargets(user.id));
});
