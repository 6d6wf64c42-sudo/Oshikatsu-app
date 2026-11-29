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

CREATE TABLE IF NOT EXISTS event (
  id TEXT PRIMARY KEY NOT NULL,
  oshi_id TEXT NOT NULL,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  venue TEXT NOT NULL DEFAULT '',
  ticket_status TEXT NOT NULL,
  seat TEXT NOT NULL DEFAULT '',
  ticket_url TEXT,
  memo TEXT NOT NULL DEFAULT '',
  attendance_prompted INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (oshi_id) REFERENCES oshi(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS event_photo (
  id TEXT PRIMARY KEY NOT NULL,
  event_id TEXT NOT NULL,
  path TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  FOREIGN KEY (event_id) REFERENCES event(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_event_oshi ON event(oshi_id);
CREATE INDEX IF NOT EXISTS idx_event_date ON event(date);
CREATE INDEX IF NOT EXISTS idx_event_photo ON event_photo(event_id);
`;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function addColumn(db: SQLite.SQLiteDatabase, statement: string): Promise<void> {
  try {
    await db.execAsync(statement);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!/duplicate column/i.test(message)) throw error;
  }
}

async function migrate(db: SQLite.SQLiteDatabase): Promise<void> {
  await addColumn(db, 'ALTER TABLE oshi ADD COLUMN started_on TEXT');
  await addColumn(db, 'ALTER TABLE purchase ADD COLUMN goods_status TEXT');
  await addColumn(db, "ALTER TABLE purchase ADD COLUMN trade_status TEXT NOT NULL DEFAULT 'none'");
  await addColumn(db, "ALTER TABLE purchase ADD COLUMN trade_memo TEXT NOT NULL DEFAULT ''");
  await addColumn(db, 'ALTER TABLE purchase ADD COLUMN event_id TEXT');
  await addColumn(db, "ALTER TABLE purchase ADD COLUMN category TEXT NOT NULL DEFAULT 'goods'");
  await db.execAsync(`
    UPDATE purchase
    SET goods_status = CASE WHEN opened = 1 THEN 'opened' ELSE 'unopened' END
    WHERE goods_status IS NULL OR goods_status = '';
  `);
}

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const db = await SQLite.openDatabaseAsync('oshikatsu.db');
      await db.execAsync(SCHEMA);
      await migrate(db);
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
