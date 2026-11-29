import * as SQLite from 'expo-sqlite';

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS oshi (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  image_path TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shop_link (
  id TEXT PRIMARY KEY NOT NULL,
  oshi_id TEXT NOT NULL,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  FOREIGN KEY (oshi_id) REFERENCES oshi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS purchase (
  id TEXT PRIMARY KEY NOT NULL,
  oshi_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  purchased_at TEXT NOT NULL,
  opened INTEGER NOT NULL,
  purchase_url TEXT,
  memo TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (oshi_id) REFERENCES oshi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS purchase_photo (
  id TEXT PRIMARY KEY NOT NULL,
  purchase_id TEXT NOT NULL,
  path TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  FOREIGN KEY (purchase_id) REFERENCES purchase(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS anniversary (
  id TEXT PRIMARY KEY NOT NULL,
  oshi_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  repeats_yearly INTEGER NOT NULL,
  shop_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (oshi_id) REFERENCES oshi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT
);

CREATE INDEX IF NOT EXISTS idx_purchase_date ON purchase(purchased_at);
CREATE INDEX IF NOT EXISTS idx_purchase_oshi ON purchase(oshi_id);
CREATE INDEX IF NOT EXISTS idx_shop_link_oshi ON shop_link(oshi_id);
CREATE INDEX IF NOT EXISTS idx_photo_purchase ON purchase_photo(purchase_id);
CREATE INDEX IF NOT EXISTS idx_anniversary_oshi ON anniversary(oshi_id);
CREATE INDEX IF NOT EXISTS idx_anniversary_date ON anniversary(date);
`;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const db = await SQLite.openDatabaseAsync('oshikatsu.db');
      await db.execAsync(SCHEMA);
      return db;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 150 * (attempt + 1)));
    }
  }
  throw lastError;
}

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openDatabase().catch((error: unknown) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}
