-- The server provisions profiles separately. Never deploy private seed data to Pages.
create schema if not exists almanac_archive;
revoke all on schema almanac_archive from public, anon, authenticated;
create table almanac_archive.before_unification (
  user_id uuid primary key references auth.users(id) on delete cascade,
  captured_at timestamptz not null default now(),
  records jsonb not null
);
revoke all on almanac_archive.before_unification from public, anon, authenticated;
alter table almanac_archive.before_unification enable row level security;

create table public.almanac_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  blueprint jsonb not null check (jsonb_typeof(blueprint)='object'),
  payload jsonb not null check (jsonb_typeof(payload)='object' and payload ?& array['rows','cats','accounts','programs','ex','sessions','prefs','checks','tasks','trips','rev','version'] and (payload->>'version')::int=1),
  revision bigint not null default 0 check (revision >= 0 and (payload->>'rev')::bigint = revision),
  change_id uuid not null default gen_random_uuid()
);
alter table public.almanac_workspaces enable row level security;
revoke all on public.almanac_workspaces from public, anon, authenticated;
grant select, update(payload,revision,change_id) on public.almanac_workspaces to authenticated;
create policy read_own_workspace on public.almanac_workspaces for select to authenticated using ((select auth.uid())=user_id);
create policy change_own_workspace on public.almanac_workspaces for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create function almanac_archive.require_next_revision() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.revision <> old.revision+1 or new.change_id=old.change_id then
   raise exception 'Invalid workspace revision';
 end if;
 return new;
end $$;
revoke all on function almanac_archive.require_next_revision() from public, anon, authenticated;
create trigger next_workspace_revision before update on public.almanac_workspaces for each row execute function almanac_archive.require_next_revision();
notify pgrst, 'reload schema';
