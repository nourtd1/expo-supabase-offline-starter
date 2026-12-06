-- Offline-first notes table.
-- updated_at        : set by the client when the user edits (used for last-write-wins).
-- server_updated_at : set by the server on every write (used as the pull cursor).

create table if not exists public.notes (
  id                uuid primary key,
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title             text not null default '',
  body              text not null default '',
  deleted           boolean not null default false,
  updated_at        timestamptz not null,
  server_updated_at timestamptz not null default now()
);

create index if not exists notes_user_cursor_idx
  on public.notes (user_id, server_updated_at);

-- Row Level Security: every user only sees and writes their own rows.
alter table public.notes enable row level security;

create policy "notes_select_own" on public.notes
  for select using (user_id = (select auth.uid()));

create policy "notes_insert_own" on public.notes
  for insert with check (user_id = (select auth.uid()));

create policy "notes_update_own" on public.notes
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- No delete policy on purpose: deletions are soft (deleted = true) so they sync to other devices.

-- Server-side last-write-wins and cursor maintenance.
create or replace function public.notes_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    -- Never let a row change owner.
    new.user_id := old.user_id;
    -- An older edit arriving late (e.g. from a device that was offline) must not overwrite a newer one.
    if new.updated_at < old.updated_at then
      return old;
    end if;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists notes_before_write on public.notes;
create trigger notes_before_write
  before insert or update on public.notes
  for each row execute function public.notes_before_write();
