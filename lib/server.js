import getDb from './db';
import { FOOD_CATEGORIES } from './seed-foods';

export const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export const num = (v, d = 0) => (v === '' || v === null || v === undefined || isNaN(+v) ? d : +v);
export const numOrNull = v => (v === '' || v === null || v === undefined || isNaN(+v) ? null : +v);

const plain = o => (o ? { ...o } : o);
export const all = (sql, ...p) => getDb().prepare(sql).all(...p).map(plain);
export const get = (sql, ...p) => plain(getDb().prepare(sql).get(...p));
export const run = (sql, ...p) => getDb().prepare(sql).run(...p);

export const ok = (data = { ok: true }) => Response.json(data);
export const bad = msg => Response.json({ error: msg }, { status: 400 });
export const body = async req => { try { return await req.json(); } catch { return {}; } };

// Mifflin-St Jeor
export function computeTargets(p, currentWeight) {
  const w = currentWeight ?? p.start_weight;
  const bmr = 10 * w + 6.25 * p.height_cm - 5 * p.age + (p.sex === 'female' ? -161 : 5);
  const tdee = bmr * p.activity;
  const adj = { cut: -500, maintain: 0, bulk: 300 }[p.goal] ?? 0;
  const custom = p.calorie_target > 0;
  const calories = custom ? Math.round(p.calorie_target) : Math.max(1200, Math.round(tdee + adj));
  const protein = Math.round(w * (p.goal === 'cut' ? 2.0 : 1.8));
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  const bmi = w / (p.height_cm / 100) ** 2;
  // Drinking water: ~35 ml per kg body weight (rounded to 50 ml), unless set manually
  const waterCustom = p.water_target_ml > 0;
  const waterAuto = Math.round((w * 35) / 50) * 50;
  const water = waterCustom ? Math.round(p.water_target_ml) : waterAuto;
  return { bmr: Math.round(bmr), tdee: Math.round(tdee), calories, protein, carbs, fat, bmi: +bmi.toFixed(1), weight: w, custom, water, waterAuto, waterCustom };
}

export const latestWeight = uid => get('SELECT weight FROM weights WHERE user_id = ? ORDER BY date DESC LIMIT 1', uid)?.weight ?? null;

export function getProfile(uid) {
  let profile = get('SELECT * FROM profile WHERE user_id = ?', uid);
  if (!profile) { // shouldn't happen (created at register), but never crash on it
    run("INSERT OR IGNORE INTO profile (user_id, name, sex, age, height_cm, start_weight, target_weight, activity, goal) VALUES (?, '', NULL, NULL, NULL, NULL, NULL, NULL, NULL)", uid);
    profile = get('SELECT * FROM profile WHERE user_id = ?', uid);
  }
  return profile;
}

// Fields that must be filled before targets can be computed
export const PROFILE_REQUIRED = ['sex', 'age', 'height_cm', 'start_weight', 'target_weight', 'activity', 'goal'];
export const isProfileComplete = p => !!p && PROFILE_REQUIRED.every(k => p[k] !== null && p[k] !== undefined && p[k] !== '');

// targets is null until the profile is complete
export function profileWithTargets(uid) {
  const profile = getProfile(uid);
  const complete = isProfileComplete(profile);
  return { profile, complete, targets: complete ? computeTargets(profile, latestWeight(uid)) : null };
}

const ACTIVITY_LEVELS = [1.2, 1.375, 1.55, 1.725, 1.9];
const inRange = (v, min, max) => v !== null && v >= min && v <= max;

/** Validate a full profile. Returns { values } or { error }. */
export function validateProfile(b) {
  const age = numOrNull(b.age), height = numOrNull(b.height_cm);
  const start = numOrNull(b.start_weight), target = numOrNull(b.target_weight);
  const activity = numOrNull(b.activity), cal = numOrNull(b.calorie_target), water = numOrNull(b.water_target_ml);
  if (!['male', 'female'].includes(b.sex)) return { error: 'Pilih jenis kelamin' };
  if (!inRange(age, 10, 100)) return { error: 'Usia harus 10–100 tahun' };
  if (!inRange(height, 100, 250)) return { error: 'Tinggi badan harus 100–250 cm' };
  if (!inRange(start, 25, 350)) return { error: 'Berat awal harus 25–350 kg' };
  if (!inRange(target, 25, 350)) return { error: 'Berat target harus 25–350 kg' };
  if (!ACTIVITY_LEVELS.includes(activity)) return { error: 'Pilih tingkat aktivitas' };
  if (!['cut', 'maintain', 'bulk'].includes(b.goal)) return { error: 'Pilih tujuan' };
  if (water !== null && water !== 0 && !inRange(water, 500, 8000)) return { error: 'Target air harus 500–8000 ml' };
  return {
    values: {
      name: String(b.name ?? '').trim().slice(0, 60), sex: b.sex, age: Math.round(age), height_cm: height,
      start_weight: start, target_weight: target, activity, goal: b.goal,
      calorie_target: cal > 0 ? cal : null,
      water_target_ml: water > 0 ? water : null,
    },
  };
}

// Run fn inside a transaction
export function tx(fn) {
  const db = getDb();
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

export const FOOD_CATS = Object.keys(FOOD_CATEGORIES);
export const foodCat = c => (FOOD_CATS.includes(c) ? c : 'lainnya');

// Meals with their ingredients and nutrition totals (computed live from foods,
// so editing a food preset updates every meal that uses it)
export function listMeals(uid, id = null) {
  const one = id !== null;
  const meals = one
    ? all('SELECT * FROM meals WHERE id = ? AND user_id = ?', id, uid)
    : all('SELECT * FROM meals WHERE user_id = ? ORDER BY name COLLATE NOCASE', uid);
  const items = all(`
    SELECT mi.id, mi.meal_id, mi.food_id, mi.qty, f.name, f.serving, f.category,
           f.calories * mi.qty AS calories, f.protein * mi.qty AS protein,
           f.carbs * mi.qty AS carbs, f.fat * mi.qty AS fat
    FROM meal_items mi JOIN meals m ON m.id = mi.meal_id JOIN foods f ON f.id = mi.food_id
    WHERE m.user_id = ? ${one ? 'AND mi.meal_id = ?' : ''} ORDER BY mi.id`, uid, ...(one ? [id] : []));
  return meals.map(m => {
    const its = items.filter(i => i.meal_id === m.id);
    const sum = k => its.reduce((a, i) => a + i[k], 0);
    return { ...m, items: its, calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  });
}

// Validate & normalise [{ food_id, qty }]; foods are shared master presets
export function cleanItems(items) {
  if (!Array.isArray(items)) return null;
  const out = items
    .map(i => ({ food_id: +i.food_id, qty: +i.qty }))
    .filter(i => i.food_id > 0 && i.qty > 0);
  if (!out.length) return null;
  const known = new Set(all('SELECT id FROM foods').map(f => f.id));
  return out.every(i => known.has(i.food_id)) ? out : null;
}
