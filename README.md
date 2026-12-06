# Expo + Supabase Offline-First Starter

An Expo (React Native) starter where **the app keeps working without a connection**. Every read and write hits SQLite on the device; a small sync engine pushes local changes to Supabase and pulls remote ones when the network comes back. Row Level Security keeps each user's data private.

I built this pattern for apps used on unreliable networks in Africa ([QuickBill](https://github.com/nourtd1/quickbill-showcase), [TauxLive](https://github.com/nourtd1/tauxlive-showcase), [Sentiwatt](https://github.com/nourtd1/sentiwatt-showcase)) and extracted the core into a starter you can reuse.

![Expo SDK 58](https://img.shields.io/badge/Expo_SDK-58-000020?style=flat-square&logo=expo&logoColor=white)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict,_zero_any-007ACC?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

## What you get

- **Local-first data** with `expo-sqlite`: the UI never waits for the network.
- **Sync engine** (~125 lines, no extra dependency): push dirty rows, then pull changes since the last cursor, with pagination.
- **Last-write-wins conflict resolution**, enforced on the server by a trigger, so a device that was offline for a week cannot overwrite newer edits.
- **Soft deletes** that propagate to every device.
- **Row Level Security** on the table: users only read and write their own rows.
- **Offline session**: the Supabase session is stored in SQLite (`expo-sqlite/kv-store`), so the user stays signed in offline.
- **Automatic sync** on app start, on return to foreground, on reconnect and after each local write.
- **Strict TypeScript** (`strict`, `noUncheckedIndexedAccess`), no `any`.
- **Tested SQL**: `npm run test:sql` runs the migration in a real Postgres (PGlite) and checks RLS and conflict handling.

## How sync works

```mermaid
sequenceDiagram
    participant UI
    participant SQLite as SQLite (device)
    participant Sync as Sync engine
    participant SB as Supabase (Postgres + RLS)

    UI->>SQLite: write (dirty = 1, updated_at = now)
    UI->>Sync: requestSync()
    Sync->>SQLite: read dirty rows
    Sync->>SB: upsert (trigger keeps the newest updated_at)
    Sync->>SQLite: dirty = 0 (only if row unchanged meanwhile)
    Sync->>SB: select where server_updated_at > cursor
    SB-->>Sync: changed rows (yours only, via RLS)
    Sync->>SQLite: apply (skip if a newer local edit is pending)
    Sync->>SQLite: save cursor
```

Two timestamps do two different jobs:

| Column | Set by | Used for |
|---|---|---|
| `updated_at` | the client, when the user edits | deciding which edit wins |
| `server_updated_at` | the server, on every write | knowing what to pull next |

## Quick start

1. **Create a Supabase project**, then run [`supabase/migrations/0001_notes.sql`](supabase/migrations/0001_notes.sql) in the SQL editor (or `npx supabase db push`).
2. **Configure the app:**
   ```bash
   cp .env.example .env   # fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
   npm install
   npx expo start
   ```
3. Sign up, add a few notes, turn on airplane mode, add more, turn it off and watch them sync.

`expo-sqlite`, `expo-crypto` and NetInfo are included in Expo Go. For production, use a development build (`npx expo run:android` / `run:ios` or EAS Build).

## Project structure

```
App.tsx                      SQLiteProvider + auth gate
src/
  db/migrations.ts           local schema, versioned with PRAGMA user_version
  db/notes.ts                repository: every write marks the row dirty
  sync/engine.ts             push → pull, last-write-wins, cursor, pagination
  sync/useSync.ts            triggers: start, foreground, reconnect, after writes
  lib/supabase.ts            client with SQLite-backed session storage
  screens/                   AuthScreen, NotesScreen
supabase/migrations/         table, RLS policies, LWW trigger
scripts/test-migration.mjs   SQL tests in PGlite
```

## Adapting it to your data

1. Add your table to `supabase/migrations/` with the same columns: `id uuid`, `user_id`, `deleted`, `updated_at`, `server_updated_at`, the RLS policies and the trigger.
2. Add the matching local table in `src/db/migrations.ts` (bump the version) with `dirty` and `updated_at`.
3. Copy `push` / `pull` in `src/sync/engine.ts` for the new table.

Always generate IDs on the device (`randomUUID()`), never on the server: that is what lets you create rows offline.

## Limits (by design, to stay simple)

- Conflicts are resolved per row, not per field: the last edit to a row wins as a whole.
- Last-write-wins trusts device clocks. If a device clock is far off, its edits can win or lose unfairly.
- Sync runs in the foreground only. Add `expo-background-task` if you need background sync.

For multi-field merging or very large datasets, look at PowerSync, ElectricSQL or WatermelonDB.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Expo dev server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (eslint-config-expo) |
| `npm run test:sql` | migration + RLS + LWW tests in PGlite |
| `npm run check` | all of the above |

## License

MIT © Annour Mahamat Abdoulaye ([@nourtd1](https://github.com/nourtd1)) · Tutorials on [YouTube](https://youtube.com/@callme_nour)
