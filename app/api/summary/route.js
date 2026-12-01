import { all, isDate, ok, profileWithTargets } from '@/lib/server';
import { withUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

// Last 7 days (ending at ?date) of intake + burned calories
export const GET = withUser((req, ctx, user) => {
  const q = req.nextUrl.searchParams.get('date');
  const end = isDate(q) ? q : new Date().toISOString().slice(0, 10);
  const base = new Date(end + 'T00:00:00Z');
  const days = Array.from({ length: 7 }, (_, i) => {
    const x = new Date(base); x.setUTCDate(base.getUTCDate() - (6 - i));
    return x.toISOString().slice(0, 10);
  });
  const intake = Object.fromEntries(all(
    'SELECT date, SUM(calories) cal, SUM(protein) p, SUM(carbs) c, SUM(fat) f FROM food_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date',
    user.id, days[0], end).map(r => [r.date, r]));
  const burned = Object.fromEntries(all(
    'SELECT date, SUM(calories_burned) burned, COUNT(*) n FROM workout_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date',
    user.id, days[0], end).map(r => [r.date, r]));
  const water = Object.fromEntries(all(
    'SELECT date, SUM(ml) ml FROM water_logs WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date',
    user.id, days[0], end).map(r => [r.date, r.ml]));
  const week = days.map(date => ({
    date,
    calories: Math.round(intake[date]?.cal ?? 0),
    protein: Math.round(intake[date]?.p ?? 0),
    carbs: Math.round(intake[date]?.c ?? 0),
    fat: Math.round(intake[date]?.f ?? 0),
    burned: Math.round(burned[date]?.burned ?? 0),
    workouts: burned[date]?.n ?? 0,
    water: Math.round(water[date] ?? 0),
  }));
  return ok({ week, ...profileWithTargets(user.id), workoutDaysLast7: week.filter(w => w.workouts > 0).length });
});
