import type { SQLiteDatabase } from "expo-sqlite";

import type { RemoteNote, RemoteNoteInsert } from "../lib/database.types";
import { supabase } from "../lib/supabase";

const CURSOR_KEY = "notes.last_pulled_at";
const PAGE_SIZE = 500;
// Rows committed by concurrent transactions can land slightly out of order.
// Re-reading a short window is safe because applying a row twice is idempotent.
const PULL_OVERLAP_MS = 60_000;

export type SyncResult = { pushed: number; pulled: number };

type DirtyRow = {
  id: string;
  title: string;
  body: string;
  deleted: number;
  updated_at: string;
};

async function push(db: SQLiteDatabase): Promise<number> {
  const dirty = await db.getAllAsync<DirtyRow>(
    "SELECT id, title, body, deleted, updated_at FROM notes WHERE dirty = 1",
  );
  if (dirty.length === 0) return 0;

  const payload: RemoteNoteInsert[] = dirty.map((row) => ({
    id: row.id,
    title: row.title,
    body: row.body,
    deleted: row.deleted === 1,
    updated_at: row.updated_at,
  }));

  const { error } = await supabase.from("notes").upsert(payload, { onConflict: "id" });
  if (error) throw new Error(`Push failed: ${error.message}`);

  // Only clear the flag if the row was not edited again while the request was in flight.
  await db.withTransactionAsync(async () => {
    for (const row of dirty) {
      await db.runAsync("UPDATE notes SET dirty = 0 WHERE id = ? AND updated_at = ?", [row.id, row.updated_at]);
    }
  });
  return dirty.length;
}

async function applyRemote(db: SQLiteDatabase, remote: RemoteNote): Promise<void> {
  const local = await db.getFirstAsync<{ updated_at: string; dirty: number }>(
    "SELECT updated_at, dirty FROM notes WHERE id = ?",
    [remote.id],
  );
  // Last write wins: keep a newer unsynced local edit, it will be pushed on the next sync.
  if (local && local.dirty === 1 && Date.parse(local.updated_at) > Date.parse(remote.updated_at)) {
    return;
  }
  await db.runAsync(
    `INSERT INTO notes (id, title, body, deleted, updated_at, dirty)
     VALUES (?, ?, ?, ?, ?, 0)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title,
       body = excluded.body,
       deleted = excluded.deleted,
       updated_at = excluded.updated_at,
       dirty = 0`,
    [remote.id, remote.title, remote.body, remote.deleted ? 1 : 0, remote.updated_at],
  );
}

async function pull(db: SQLiteDatabase): Promise<number> {
  const cursorRow = await db.getFirstAsync<{ value: string }>("SELECT value FROM sync_meta WHERE key = ?", [
    CURSOR_KEY,
  ]);
  let cursor = cursorRow?.value ?? new Date(0).toISOString();
  // Fixed lower bound for the whole run; pages are walked with an offset.
  const since = new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString();
  let total = 0;

  for (;;) {
    const { data, error } = await supabase
      .from("notes")
      .select("*")
      .gt("server_updated_at", since)
      .order("server_updated_at", { ascending: true })
      .range(total, total + PAGE_SIZE - 1);
    if (error) throw new Error(`Pull failed: ${error.message}`);

    const rows: RemoteNote[] = data;
    if (rows.length === 0) break;

    await db.withTransactionAsync(async () => {
      for (const remote of rows) {
        await applyRemote(db, remote);
      }
    });

    const last = rows[rows.length - 1];
    if (last && last.server_updated_at > cursor) cursor = last.server_updated_at;
    total += rows.length;
    if (rows.length < PAGE_SIZE) break;
  }

  await db.runAsync(
    "INSERT INTO sync_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    [CURSOR_KEY, cursor],
  );
  return total;
}

let inFlight: Promise<SyncResult> | null = null;

/** Push local changes, then pull remote ones. Concurrent calls share the same run. */
export function sync(db: SQLiteDatabase): Promise<SyncResult> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    try {
      const pushed = await push(db);
      const pulled = await pull(db);
      return { pushed, pulled };
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
