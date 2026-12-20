-- Almanac v0.1 schema: three tables, row-level security, last-writer-wins trigger.

create table public.entries (
  id text primary key,
  type text not null check (type in ('habit_check','moment','commitment','milestone','trip','note','review')),
  day date not null,
  time text,
  tz text not null,
  text text not null default '',
  tags text[] not null default '{}',
  people text[] not null default '{}',
  place jsonb,
  photo_ids text[] not null default '{}',
  goal_ids text[] not null default '{}',
  habit_id text,
  value double precision,
  extra jsonb not null default '{}'::jsonb,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  user_id uuid not null default auth.uid(),
  synced_at timestamptz not null default clock_timestamp()
);

create table public.habits (
  id text primary key,
  name text not null,
  icon text not null,
  color text,
  kind text not null check (kind in ('done','count','minutes')),
  target double precision,
  unit text,
  sort double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  user_id uuid not null default auth.uid(),
  synced_at timestamptz not null default clock_timestamp()
);

create table public.habit_schedules (
  id text primary key,
  habit_id text not null,
  effective_from date not null,
  rule jsonb not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  user_id uuid not null default auth.uid(),
  synced_at timestamptz not null default clock_timestamp()
);

create index entries_user_synced_idx on public.entries (user_id, synced_at);
create index habits_user_synced_idx on public.habits (user_id, synced_at);
create index habit_schedules_user_synced_idx on public.habit_schedules (user_id, synced_at);

-- Newest edit wins, whichever device syncs first.
create function public.almanac_lww() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.updated_at < old.updated_at then
      return null; -- keep the stored (newer) row
    end if;
    new.user_id := old.user_id;
  end if;
  new.synced_at := pg_catalog.clock_timestamp();
  return new;
end;
$$;

create trigger almanac_lww before insert or update on public.entries
  for each row execute function public.almanac_lww();
create trigger almanac_lww before insert or update on public.habits
  for each row execute function public.almanac_lww();
create trigger almanac_lww before insert or update on public.habit_schedules
  for each row execute function public.almanac_lww();

alter table public.entries enable row level security;
alter table public.habits enable row level security;
alter table public.habit_schedules enable row level security;

create policy entries_owner on public.entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy habits_owner on public.habits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy habit_schedules_owner on public.habit_schedules for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The public (anon) key must never touch these tables.
revoke all on public.entries from anon;
revoke all on public.habits from anon;
revoke all on public.habit_schedules from anon;
