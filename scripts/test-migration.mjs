import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
const db = new PGlite();
const q = (s, p) => db.query(s, p);
// Runs the SQL migration in PGlite (Postgres in WASM) and checks RLS + last-write-wins.
// Usage: npm run test:sql
// Minimal stand-ins for Supabase's auth schema and roles.
await db.exec(`
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create role authenticated;
  grant usage on schema public, auth to authenticated;
  grant execute on function auth.uid() to authenticated;
`);
await db.exec(readFileSync(process.argv[2], "utf8"));
await db.exec(`grant select, insert, update, delete on public.notes to authenticated;`);
const A = "11111111-1111-1111-1111-111111111111", B = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users values ('${A}'), ('${B}')`);
async function as(user, sql, params) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${user}', false);`);
  try { return await q(sql, params); } finally { await db.exec("reset role;"); }
}
const upsert = `insert into public.notes (id, title, body, deleted, updated_at) values ($1,$2,'',false,$3)
  on conflict (id) do update set title = excluded.title, body = excluded.body, deleted = excluded.deleted, updated_at = excluded.updated_at`;
const N = "33333333-3333-3333-3333-333333333333";
let ok = true; const check = (name, cond) => { console.log((cond ? "PASS " : "FAIL ") + name); ok &&= cond; };

await as(A, upsert, [N, "v2 newer", "2026-12-06T10:00:00Z"]);
let r = await as(A, "select title, user_id, server_updated_at from public.notes where id = $1", [N]);
check("insert sets user_id from auth.uid()", r.rows[0]?.user_id === A);
const s1 = r.rows[0].server_updated_at;
await as(A, upsert, [N, "v1 stale", "2026-12-06T09:00:00Z"]);
r = await as(A, "select title, server_updated_at from public.notes where id = $1", [N]);
check("stale update is ignored (LWW)", r.rows[0]?.title === "v2 newer");
await as(A, upsert, [N, "v3 newest", "2026-12-06T11:00:00Z"]);
r = await as(A, "select title, server_updated_at from public.notes where id = $1", [N]);
check("newer update wins", r.rows[0]?.title === "v3 newest");
check("server_updated_at advances", r.rows[0].server_updated_at > s1);
r = await as(B, "select * from public.notes");
check("RLS: user B cannot read A's notes", r.rows.length === 0);
let blocked = false;
try { await as(B, upsert, [N, "hijack", "2027-01-01T00:00:00Z"]); } catch { blocked = true; }
r = await as(A, "select title from public.notes where id = $1", [N]);
check("RLS: user B cannot overwrite A's note", r.rows[0]?.title === "v3 newest" && blocked);
let delBlocked = (await as(A, "delete from public.notes where id = $1", [N])).affectedRows === 0;
check("hard delete is not allowed (soft delete only)", delBlocked);
console.log(ok ? "ALL PASS" : "SOME FAILED"); process.exit(ok ? 0 : 1);
