import type { SQLiteDatabase } from "expo-sqlite";
import { randomUUID } from "expo-crypto";

export type Note = {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
  dirty: boolean;
};

type NoteRow = {
  id: string;
  title: string;
  body: string;
  updated_at: string;
  dirty: number;
};

function toNote(row: NoteRow): Note {
  return { id: row.id, title: row.title, body: row.body, updatedAt: row.updated_at, dirty: row.dirty === 1 };
}

// All writes go to SQLite first and are flagged dirty; the sync engine pushes them later.

export async function listNotes(db: SQLiteDatabase): Promise<Note[]> {
  const rows = await db.getAllAsync<NoteRow>(
    "SELECT id, title, body, updated_at, dirty FROM notes WHERE deleted = 0 ORDER BY updated_at DESC",
  );
  return rows.map(toNote);
}

export async function createNote(db: SQLiteDatabase, title: string, body = ""): Promise<string> {
  const id = randomUUID();
  await db.runAsync(
    "INSERT INTO notes (id, title, body, deleted, updated_at, dirty) VALUES (?, ?, ?, 0, ?, 1)",
    [id, title, body, new Date().toISOString()],
  );
  return id;
}

export async function updateNote(
  db: SQLiteDatabase,
  id: string,
  changes: { title?: string; body?: string },
): Promise<void> {
  await db.runAsync(
    `UPDATE notes
        SET title = COALESCE(?, title),
            body = COALESCE(?, body),
            updated_at = ?,
            dirty = 1
      WHERE id = ?`,
    [changes.title ?? null, changes.body ?? null, new Date().toISOString(), id],
  );
}

export async function deleteNote(db: SQLiteDatabase, id: string): Promise<void> {
  // Soft delete so the deletion reaches the server and the user's other devices.
  await db.runAsync("UPDATE notes SET deleted = 1, updated_at = ?, dirty = 1 WHERE id = ?", [
    new Date().toISOString(),
    id,
  ]);
}

export async function clearLocalData(db: SQLiteDatabase): Promise<void> {
  await db.execAsync("DELETE FROM notes; DELETE FROM sync_meta;");
}
