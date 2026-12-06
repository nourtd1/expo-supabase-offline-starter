import type { SQLiteDatabase } from "expo-sqlite";

const LATEST_VERSION = 1;

export async function migrate(db: SQLiteDatabase): Promise<void> {
  await db.execAsync("PRAGMA journal_mode = WAL;");

  const row = await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version");
  let version = row?.user_version ?? 0;
  if (version >= LATEST_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      CREATE TABLE notes (
        id         TEXT PRIMARY KEY NOT NULL,
        title      TEXT NOT NULL DEFAULT '',
        body       TEXT NOT NULL DEFAULT '',
        deleted    INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        dirty      INTEGER NOT NULL DEFAULT 1
      );
      CREATE INDEX notes_dirty_idx ON notes (dirty);
      CREATE TABLE sync_meta (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
    `);
    version = 1;
  }

  // Add future migrations here: if (version === 1) { ...; version = 2; }

  await db.execAsync(`PRAGMA user_version = ${version}`);
}
