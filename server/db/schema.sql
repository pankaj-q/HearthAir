-- HearthAir Normalized Relational Schema (SQLite / PostgreSQL-compatible)

CREATE TABLE IF NOT EXISTS households (
  id TEXT PRIMARY KEY,
  city_slug TEXT NOT NULL,
  city_name TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  kids_count INTEGER NOT NULL DEFAULT 0,
  has_asthma_or_elderly INTEGER NOT NULL DEFAULT 0,
  heating_source TEXT NOT NULL DEFAULT 'gas',
  commute_mode TEXT NOT NULL DEFAULT 'car_mixed',
  has_hepa_purifier INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS air_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  city_slug TEXT NOT NULL,
  city_name TEXT NOT NULL,
  pm25 REAL NOT NULL,
  pm10 REAL NOT NULL,
  us_aqi INTEGER NOT NULL,
  no2 REAL NOT NULL,
  hourly_json TEXT NOT NULL,
  source TEXT NOT NULL,
  fetched_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_air_snapshots_city_fetched
  ON air_snapshots (city_slug, fetched_at DESC);

CREATE TABLE IF NOT EXISTS routine_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id TEXT NOT NULL,
  routine_id TEXT NOT NULL,
  log_date TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 1,
  completed_at TEXT NOT NULL,
  FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_routine_logs_unique
  ON routine_logs (household_id, routine_id, log_date);

CREATE TABLE IF NOT EXISTS hack_adoptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id TEXT NOT NULL,
  hack_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  adopted_at TEXT NOT NULL,
  FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_hack_adoptions_unique
  ON hack_adoptions (household_id, hack_id);

CREATE TABLE IF NOT EXISTS assistant_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id TEXT NOT NULL,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  aqi_context INTEGER,
  created_at TEXT NOT NULL,
  FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_assistant_messages_household_created
  ON assistant_messages (household_id, created_at DESC);
