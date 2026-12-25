-- Copies of an account, kept beside it.
--
-- The app takes a copy of the whole account about once a week, on its own,
-- once everything is saved, and before any restore. A copy is the account
-- document as it was, with its workouts in it; finished years stored apart
-- are named by their markers, as in the account itself, since those
-- documents are written once and never change.
--
-- A copy is written once. The app keeps the newest few and removes older
-- ones; restoring one is an ordinary save of the account, so the revision
-- guard on the account applies to it like any other change.
--
-- Until this table exists the app takes no copies and says so.

create table public.almanac_workspace_backups (
  user_id uuid not null references public.almanac_workspaces(user_id) on delete cascade,
  id uuid not null,
  taken_at timestamptz not null default now(),
  reason text not null check (reason in ('weekly', 'manual', 'before-restore')),
  revision bigint not null check (revision >= 0),
  summary jsonb not null default '{}'::jsonb check (jsonb_typeof(summary) = 'object'),
  -- coalesce: a missing key makes a comparison null, which a check lets through.
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and coalesce(payload->>'version' = '1', false)
    and coalesce(jsonb_typeof(payload->'sessions') = 'array', false)
    and coalesce(jsonb_typeof(payload->'rows') = 'array', false)
  ),
  primary key (user_id, id)
);
create index almanac_workspace_backups_recent on public.almanac_workspace_backups (user_id, taken_at desc);

-- The time of a copy is the server's.
create function almanac_archive.stamp_backup() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.taken_at := now();
  return new;
end $$;
revoke all on function almanac_archive.stamp_backup() from public, anon, authenticated;
create trigger almanac_workspace_backups_stamp before insert on public.almanac_workspace_backups
for each row execute function almanac_archive.stamp_backup();

alter table public.almanac_workspace_backups enable row level security;
revoke all on public.almanac_workspace_backups from public, anon, authenticated;
-- No update: a copy is never changed.
grant select, insert, delete on public.almanac_workspace_backups to authenticated;
create policy read_own_backups on public.almanac_workspace_backups for select to authenticated using ((select auth.uid())=user_id);
create policy take_own_backups on public.almanac_workspace_backups for insert to authenticated with check ((select auth.uid())=user_id);
create policy drop_own_backups on public.almanac_workspace_backups for delete to authenticated using ((select auth.uid())=user_id);

notify pgrst, 'reload schema';
