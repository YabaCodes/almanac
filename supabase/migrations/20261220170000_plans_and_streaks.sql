-- Almanac v0.3: plans (things defined once: rhythm blocks, pillars, goals, obligations) and streak habits.
-- Additive: no existing column or row changes. Older app versions ignore the new table and, until they update,
-- never see a streak habit's kind in any code path that writes.

create table public.plans (
  id text primary key,
  kind text not null check (kind in ('rhythm','pillar','money','progress','obligation')),
  title text not null,
  data jsonb not null default '{}'::jsonb,
  sort double precision not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  user_id uuid not null default auth.uid(),
  synced_at timestamptz not null default clock_timestamp()
);

create index plans_user_synced_idx on public.plans (user_id, synced_at);

-- Newest edit wins, whichever device syncs first (the function made in the init migration).
create trigger almanac_lww before insert or update on public.plans
  for each row execute function public.almanac_lww();

alter table public.plans enable row level security;

create policy plans_owner on public.plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The public (anon) key must never touch this table.
revoke all on public.plans from anon;

-- A streak habit is held (check value 1) or slipped (0). The init migration's inline check on
-- habits.kind got Postgres's default name, habits_kind_check.
alter table public.habits
  drop constraint habits_kind_check,
  add constraint habits_kind_check check (kind in ('done','count','minutes','streak'));
