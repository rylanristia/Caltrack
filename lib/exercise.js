// Calories-burned estimation with MET values (Compendium of Physical Activities 2011).
// kcal = MET × 3.5 × weight(kg) ÷ 200 × minutes  (≈ MET × kg × hours)
// Shared by the client (live preview) and the server (auto-fill on save).

// [key, label, MET, category]
export const ACTIVITIES = [
  ['walk', 'Jalan santai (4 km/j)', 3.5, 'cardio'],
  ['walk_fast', 'Jalan cepat (6 km/j)', 5, 'cardio'],
  ['hike', 'Hiking / naik gunung', 6, 'cardio'],
  ['stairs', 'Naik tangga', 8, 'cardio'],
  ['jog', 'Jogging (8 km/j)', 8, 'cardio'],
  ['run', 'Lari (10 km/j)', 9.8, 'cardio'],
  ['run_fast', 'Lari cepat (12 km/j)', 11.5, 'cardio'],
  ['cycle', 'Bersepeda santai (<16 km/j)', 4, 'cardio'],
  ['cycle_mod', 'Bersepeda sedang (19–22 km/j)', 8, 'cardio'],
  ['cycle_stat', 'Sepeda statis / spinning', 7, 'cardio'],
  ['elliptical', 'Elliptical', 5, 'cardio'],
  ['rowing', 'Rowing machine', 7, 'cardio'],
  ['swim', 'Renang', 6, 'cardio'],
  ['rope', 'Lompat tali', 11, 'cardio'],
  ['hiit', 'HIIT / circuit training', 8, 'cardio'],
  ['aerobic', 'Senam aerobik / zumba', 6.5, 'cardio'],
  ['dance', 'Menari', 5, 'cardio'],
  ['boxing', 'Tinju / kickboxing', 7.8, 'cardio'],
  ['martial', 'Bela diri (silat, karate, dll)', 5.3, 'cardio'],
  ['cardio', 'Kardio umum (sedang)', 6, 'cardio'],
  ['football', 'Futsal / sepak bola', 7, 'cardio'],
  ['badminton', 'Badminton', 5.5, 'cardio'],
  ['basket', 'Basket', 6.5, 'cardio'],
  ['volley', 'Voli', 4, 'cardio'],
  ['tennis', 'Tenis', 7.3, 'cardio'],
  ['weights', 'Angkat beban (umum)', 3.5, 'strength'],
  ['weights_mod', 'Angkat beban (sedang, istirahat singkat)', 5, 'strength'],
  ['weights_hard', 'Angkat beban (berat / intens)', 6, 'strength'],
  ['calisthenics', 'Calisthenics (push up, pull up, plank)', 3.8, 'strength'],
  ['yoga', 'Yoga', 2.5, 'mobility'],
  ['pilates', 'Pilates', 3, 'mobility'],
  ['stretch', 'Stretching / mobility', 2.3, 'mobility'],
];

export const ACTIVITY = Object.fromEntries(ACTIVITIES.map(([key, label, met, category]) => [key, { key, label, met, category }]));

// Name keywords → activity. Order matters: more specific patterns first.
const RULES = [
  [/push ?up|pull ?up|chin ?up|dips|plank|sit ?up|crunch|calisthenic|bodyweight|muscle ?up/, 'calisthenics'], // before /run/ ("crunch")
  [/jalan cepat|brisk|power ?walk/, 'walk_fast'],
  [/hik|mendaki|naik gunung|trek/, 'hike'],
  [/tangga|stair/, 'stairs'],
  [/sprint|lari cepat/, 'run_fast'],
  [/jog/, 'jog'],
  [/lari|run|treadmill/, 'run'],
  [/jalan|walk/, 'walk'],
  [/statis|stationary|spin/, 'cycle_stat'],
  [/sepeda|cycl|gowes|bike|biking/, 'cycle'],
  [/elliptical/, 'elliptical'],
  [/rowing|dayung/, 'rowing'],
  [/renang|swim/, 'swim'],
  [/tali|skipping|jump ?rope/, 'rope'],
  [/hiit|circuit|tabata|crossfit|burpee/, 'hiit'],
  [/senam|aerobi|zumba/, 'aerobic'],
  [/dance|menari|joget/, 'dance'],
  [/tinju|box|muay|kickbox/, 'boxing'],
  [/silat|karate|taekwondo|judo|bela diri|martial/, 'martial'],
  [/futsal|bola|soccer|football/, 'football'],
  [/badminton|bulu ?tangkis/, 'badminton'],
  [/basket/, 'basket'],
  [/voli|volley/, 'volley'],
  [/tenis|tennis|padel/, 'tennis'],
  [/yoga/, 'yoga'],
  [/pilates/, 'pilates'],
  [/stretch|peregangan|mobility|mobilitas|foam/, 'stretch'],
];

const FALLBACK = { cardio: 'cardio', strength: 'weights', mobility: 'stretch' };

/** Best-guess activity key from an exercise name (+ plan category as fallback). */
export function guessActivity(name = '', category) {
  const s = String(name).toLowerCase();
  for (const [re, key] of RULES) if (re.test(s)) return key;
  return FALLBACK[category] || 'weights';
}

/** Training sets → minutes, ~3 min per set incl. rest (used when no duration is given). */
export const SET_MINUTES = 3;

/**
 * Minutes used for the estimate: the duration if given, otherwise sets × 3 for
 * strength-type activities. Returns { minutes, fromSets }.
 */
export function effectiveMinutes({ duration_min, sets }, key) {
  if (+duration_min > 0) return { minutes: +duration_min, fromSets: false };
  if (+sets > 0 && ACTIVITY[key]?.category === 'strength') return { minutes: +sets * SET_MINUTES, fromSets: true };
  return { minutes: 0, fromSets: false };
}

export const burnKcal = (met, weightKg, minutes) => (met * 3.5 * weightKg / 200) * minutes;

/** Full estimate for a workout entry. weight = user's body weight (kg). */
export function estimateWorkout({ name, category, activity, duration_min, sets }, weight) {
  const key = ACTIVITY[activity] ? activity : guessActivity(name, category);
  const { minutes, fromSets } = effectiveMinutes({ duration_min, sets }, key);
  const met = ACTIVITY[key].met;
  return { key, met, minutes, fromSets, kcal: Math.round(burnKcal(met, weight || 0, minutes)) };
}
