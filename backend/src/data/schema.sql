PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  city_slug     TEXT    NOT NULL,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  operator      TEXT    NOT NULL,
  power_kw      REAL    NOT NULL CHECK (power_kw > 0),
  charging_type TEXT    NOT NULL CHECK (charging_type IN ('Normalladeeinrichtung','Schnellladeeinrichtung')),
  points        INTEGER NOT NULL CHECK (points >= 1),
  post_code     TEXT    CHECK (post_code IS NULL OR length(post_code) = 5),
  place         TEXT,
  city_slug     TEXT,
  lat           REAL    NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon           REAL    NOT NULL CHECK (lon BETWEEN -180 AND 180),
  is_private    INTEGER NOT NULL DEFAULT 0 CHECK (is_private IN (0,1)),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stations_city ON stations(city_slug);
CREATE INDEX IF NOT EXISTS idx_stations_user ON stations(user_id);

CREATE TABLE IF NOT EXISTS connectors (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  station_id INTEGER NOT NULL REFERENCES stations(id) ON DELETE CASCADE,
  type       TEXT    NOT NULL,
  power_kw   REAL    NOT NULL CHECK (power_kw > 0)
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source     TEXT    NOT NULL CHECK (source IN ('bnetza','community')),
  station_id TEXT    NOT NULL,
  city_slug  TEXT,
  created_at TEXT    NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, source, station_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  email      TEXT NOT NULL,
  message    TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);