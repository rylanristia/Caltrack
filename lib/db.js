import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { BASIC_FOODS, EXTRA_FOODS, MORE_FOODS } from './seed-foods';

function open() {
  // DB_PATH lets hosting point the file at a persistent volume (e.g. /data/caltrack.db on Railway)
  const file = process.env.DB_PATH || path.join(process.cwd(), 'caltrack.db');
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file, { timeout: 5000 });
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  return db;
}

// Food seed versions (master presets, shared by all users). Each version is applied once.
const FOOD_SEEDS = [['seed_foods_v2', BASIC_FOODS], ['seed_foods_v3', EXTRA_FOODS], ['seed_foods_v4', MORE_FOODS]];

const SAMPLE_PLAN = [
  [1, 'Bench Press', 'strength', 4, '8-10', null, 'Push day', 1],
  [1, 'Overhead Press', 'strength', 3, '8-10', null, '', 2],
  [1, 'Tricep Dips', 'strength', 3, '12', null, '', 3],
  [2, 'Jogging', 'cardio', null, null, 30, 'Zona 2', 1],
  [3, 'Pull Up', 'strength', 4, '6-8', null, 'Pull day', 1],
  [3, 'Barbell Row', 'strength', 4, '8-10', null, '', 2],
  [3, 'Bicep Curl', 'strength', 3, '12', null, '', 3],
  [4, 'Stretching', 'mobility', null, null, 20, '', 1],
  [5, 'Squat', 'strength', 4, '8', null, 'Leg day', 1],
  [5, 'Romanian Deadlift', 'strength', 3, '10', null, '', 2],
  [5, 'Plank', 'strength', 3, '60 dtk', null, '', 3],
  [6, 'Bersepeda', 'cardio', null, null, 45, '', 1],
];

const USER_FK = 'INTEGER REFERENCES users(id) ON DELETE CASCADE';

const profileTable = name => `CREATE TABLE IF NOT EXISTS ${name} (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        ${USER_FK} UNIQUE,
    name           TEXT    DEFAULT '',
    sex            TEXT    DEFAULT 'male',      -- male | female
    age            INTEGER DEFAULT 25,
    height_cm      REAL    DEFAULT 170,
    start_weight   REAL    DEFAULT 70,
    target_weight  REAL    DEFAULT 65,
    activity       REAL    DEFAULT 1.375,       -- TDEE multiplier
    goal           TEXT    DEFAULT 'cut',       -- cut | maintain | bulk
    calorie_target REAL,                        -- null = automatic from formula
    water_target_ml REAL                        -- null = automatic (35 ml per kg)
  )`;
const PROFILE_COLS = 'name, sex, age, height_cm, start_weight, target_weight, activity, goal, calorie_target';

const weightsTable = name => `CREATE TABLE IF NOT EXISTS ${name} (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id ${USER_FK},
    date    TEXT NOT NULL,
    weight  REAL NOT NULL,
    UNIQUE (user_id, date)
  )`;

const hasCol = (db, table, col) => db.prepare(`PRAGMA table_info(${table})`).all().some(c => c.name === col);

// Rebuild a table whose constraints changed (SQLite can't ALTER constraints)
function rebuild(db, table, createSql, cols) {
  db.exec('BEGIN');
  try {
    db.exec(`${createSql(table + '_new')};
      INSERT INTO ${table}_new (${cols}) SELECT ${cols} FROM ${table};
      DROP TABLE ${table};
      ALTER TABLE ${table}_new RENAME TO ${table};`);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

// Schema, migrations and seed data. Every step is idempotent, so it is safe to
// re-run whenever this module is (re)loaded, including after hot reloads in dev.
function migrate(db) {
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'user',  -- user | admin
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- token_hash = sha256 of the cookie token (the raw token is never stored)
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL  -- epoch ms
  );

  ${profileTable('profile')};
  ${weightsTable('weights')};

  -- Master food presets: shared by every user (not per account)
  CREATE TABLE IF NOT EXISTS foods (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT NOT NULL,
    serving  TEXT DEFAULT '1 porsi',
    calories REAL NOT NULL DEFAULT 0,
    protein  REAL NOT NULL DEFAULT 0,
    carbs    REAL NOT NULL DEFAULT 0,
    fat      REAL NOT NULL DEFAULT 0,
    category TEXT DEFAULT 'lainnya'
  );

  CREATE TABLE IF NOT EXISTS food_logs (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id  ${USER_FK},
    date     TEXT NOT NULL,
    meal     TEXT NOT NULL DEFAULT 'breakfast',  -- breakfast | lunch | dinner | snack
    name     TEXT NOT NULL,
    qty      REAL NOT NULL DEFAULT 1,
    calories REAL NOT NULL DEFAULT 0,
    protein  REAL NOT NULL DEFAULT 0,
    carbs    REAL NOT NULL DEFAULT 0,
    fat      REAL NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS plan_items (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      ${USER_FK},
    day          INTEGER NOT NULL CHECK (day BETWEEN 0 AND 6),  -- 0 = Minggu
    name         TEXT NOT NULL,
    category     TEXT DEFAULT 'strength',   -- strength | cardio | mobility
    sets         INTEGER,
    reps         TEXT,
    duration_min REAL,
    notes        TEXT DEFAULT '',
    sort         INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS workout_logs (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         ${USER_FK},
    date            TEXT NOT NULL,
    plan_item_id    INTEGER REFERENCES plan_items(id) ON DELETE SET NULL,
    name            TEXT NOT NULL,
    sets            INTEGER,
    reps            TEXT,
    weight_kg       REAL,
    duration_min    REAL,
    calories_burned REAL DEFAULT 0,
    activity        TEXT,      -- lib/exercise.js ACTIVITIES key used for the estimate
    met             REAL,
    burn_auto       INTEGER NOT NULL DEFAULT 0  -- 1 = calories_burned was estimated
  );

  -- Drinking water, one row per drink
  CREATE TABLE IF NOT EXISTS water_logs (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    ${USER_FK},
    date       TEXT NOT NULL,
    ml         REAL NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS meals (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id ${USER_FK},
    name    TEXT NOT NULL,
    notes   TEXT DEFAULT ''
  );

  -- qty = multiple of the food's serving (e.g. 1.5 x "100 g" = 150 g).
  -- Ownership follows the meal; foods are master presets.
  CREATE TABLE IF NOT EXISTS meal_items (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
    food_id INTEGER NOT NULL REFERENCES foods(id) ON DELETE CASCADE,
    qty     REAL NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS meta (
    key   TEXT PRIMARY KEY,
    value TEXT
  );
`);

// --- Migrations for databases created before user accounts existed ---
if (!hasCol(db, 'profile', 'calorie_target')) db.exec('ALTER TABLE profile ADD COLUMN calorie_target REAL');
if (!hasCol(db, 'foods', 'category')) db.exec("ALTER TABLE foods ADD COLUMN category TEXT DEFAULT 'lainnya'");

// Roles: there must always be an admin once accounts exist (the oldest account)
if (!hasCol(db, 'users', 'role')) db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user'");
db.exec(`UPDATE users SET role = 'admin'
         WHERE id = (SELECT MIN(id) FROM users) AND NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin')`);

// profile was a single row (id = 1) and weights had a global UNIQUE(date): rebuild both.
// Existing rows keep user_id NULL and are claimed by the first account that registers.
if (!hasCol(db, 'profile', 'user_id')) rebuild(db, 'profile', profileTable, PROFILE_COLS);
if (!hasCol(db, 'weights', 'user_id')) rebuild(db, 'weights', weightsTable, 'date, weight');
if (!hasCol(db, 'profile', 'water_target_ml')) db.exec('ALTER TABLE profile ADD COLUMN water_target_ml REAL');
if (!hasCol(db, 'workout_logs', 'activity')) db.exec('ALTER TABLE workout_logs ADD COLUMN activity TEXT');
if (!hasCol(db, 'workout_logs', 'met')) db.exec('ALTER TABLE workout_logs ADD COLUMN met REAL');
if (!hasCol(db, 'workout_logs', 'burn_auto')) db.exec('ALTER TABLE workout_logs ADD COLUMN burn_auto INTEGER NOT NULL DEFAULT 0');
for (const t of ['food_logs', 'plan_items', 'workout_logs', 'meals']) {
  if (!hasCol(db, t, 'user_id')) db.exec(`ALTER TABLE ${t} ADD COLUMN user_id ${USER_FK}`);
}

db.exec(`
  DROP INDEX IF EXISTS idx_food_logs_date;
  DROP INDEX IF EXISTS idx_workout_logs_date;
  CREATE INDEX IF NOT EXISTS idx_food_logs_user_date    ON food_logs(user_id, date);
  CREATE INDEX IF NOT EXISTS idx_workout_logs_user_date ON workout_logs(user_id, date);
  DROP INDEX IF EXISTS idx_foods_user;
  CREATE INDEX IF NOT EXISTS idx_plan_items_user        ON plan_items(user_id);
  CREATE INDEX IF NOT EXISTS idx_meals_user             ON meals(user_id);
  CREATE INDEX IF NOT EXISTS idx_water_logs_user_date   ON water_logs(user_id, date);
  CREATE INDEX IF NOT EXISTS idx_meal_items_meal        ON meal_items(meal_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_user          ON sessions(user_id);
`);

// Accounts registered before profiles started empty got placeholder defaults
// (25 y, 170 cm, 70→65 kg…). Empty the ones never edited so those users are asked
// to fill in their real data. Runs once.
if (!db.prepare('SELECT 1 FROM meta WHERE key = ?').get('profile_blank_defaults_v1')) {
  db.exec(`
    UPDATE profile SET name = '', sex = NULL, age = NULL, height_cm = NULL, start_weight = NULL,
                       target_weight = NULL, activity = NULL, goal = NULL
    WHERE user_id IS NOT NULL AND calorie_target IS NULL
      AND name = (SELECT username FROM users WHERE users.id = profile.user_id)
      AND sex = 'male' AND age = 25 AND height_cm = 170 AND start_weight = 70
      AND target_weight = 65 AND activity = 1.375 AND goal = 'cut';
    INSERT INTO meta (key, value) VALUES ('profile_blank_defaults_v1', datetime('now'));`);
}

// Foods were briefly per-user copies (foods.user_id). Merge them back into one
// master list: per name keep the oldest row, point meal ingredients at it and
// drop the duplicates. The leftover user_id column is unused (always NULL); it
// can't be dropped because it carries a foreign key.
if (hasCol(db, 'foods', 'user_id') && !db.prepare('SELECT 1 FROM meta WHERE key = ?').get('foods_master_v1')) {
  db.exec('BEGIN');
  try {
    db.exec(`
      CREATE TEMP TABLE food_canon AS
        SELECT f.id, (SELECT MIN(g.id) FROM foods g WHERE g.name = f.name COLLATE NOCASE) AS keep_id FROM foods f;
      UPDATE meal_items SET food_id = (SELECT keep_id FROM food_canon c WHERE c.id = meal_items.food_id)
        WHERE food_id IN (SELECT id FROM food_canon WHERE id <> keep_id);
      DELETE FROM foods WHERE id IN (SELECT id FROM food_canon WHERE id <> keep_id);
      UPDATE foods SET user_id = NULL;
      DROP TABLE food_canon;
      INSERT INTO meta (key, value) VALUES ('foods_master_v1', datetime('now'));`);
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
}

for (const [key, list] of FOOD_SEEDS) {
  if (db.prepare('SELECT 1 FROM meta WHERE key = ?').get(key)) continue;
  db.exec('BEGIN');
  seedFoods(db, list);
  db.prepare("INSERT INTO meta (key, value) VALUES (?, datetime('now'))").run(key);
  db.exec('COMMIT');
}
}

// Adds master presets whose name doesn't exist yet, so edits & deletions are respected
function seedFoods(db, list) {
  const exists = db.prepare('SELECT id FROM foods WHERE name = ? COLLATE NOCASE');
  const ins = db.prepare('INSERT INTO foods (name, serving, calories, protein, carbs, fat, category) VALUES (?,?,?,?,?,?,?)');
  const setCat = db.prepare("UPDATE foods SET category = ? WHERE id = ? AND (category IS NULL OR category = 'lainnya')");
  for (const f of list) {
    const row = exists.get(f[0]);
    if (row) setCat.run(f[6], row.id);
    else ins.run(...f);
  }
}

/**
 * Prepare a freshly registered user. Call inside a transaction.
 * claimLegacy: the first account adopts data created before accounts existed.
 */
export function setupUser(userId, { claimLegacy = false } = {}) {
  const db = getDb();
  if (claimLegacy) {
    for (const t of ['profile', 'weights', 'food_logs', 'plan_items', 'workout_logs', 'meals']) {
      db.prepare(`UPDATE ${t} SET user_id = ? WHERE user_id IS NULL`).run(userId);
    }
  }
  // New accounts start with an empty profile; the app asks them to fill it in first
  db.prepare("INSERT OR IGNORE INTO profile (user_id, name, sex, age, height_cm, start_weight, target_weight, activity, goal) VALUES (?, '', NULL, NULL, NULL, NULL, NULL, NULL, NULL)").run(userId);
  if (db.prepare('SELECT COUNT(*) c FROM plan_items WHERE user_id = ?').get(userId).c === 0) {
    const ins = db.prepare('INSERT INTO plan_items (user_id, day, name, category, sets, reps, duration_min, notes, sort) VALUES (?,?,?,?,?,?,?,?,?)');
    for (const p of SAMPLE_PLAN) ins.run(userId, ...p);
  }
}

let migrated = false; // resets whenever this module is re-evaluated

// Opened lazily on first query; one connection reused across hot reloads in dev
export default function getDb() {
  const db = (globalThis.__caltrackDb ??= open());
  if (!migrated) { migrate(db); migrated = true; }
  return db;
}
