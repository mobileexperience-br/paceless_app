alter table public.activities drop constraint if exists activities_source_check;
alter table public.activities
  add constraint activities_source_check
    check (source in ('paceless', 'healthkit', 'health_connect', 'garmin', 'polar', 'coros')) not valid;
alter table public.activities validate constraint activities_source_check;

create table public.watch_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('garmin', 'polar', 'coros')),
  external_user_id text not null,
  access_token text not null,
  refresh_token text,
  access_expires_at timestamptz,
  status text not null default 'active' check (status in ('active', 'reconnect_required')),
  last_sync_at timestamptz,
  connected_at timestamptz not null default now(),
  unique (user_id, provider),
  unique (provider, external_user_id)
);

alter table public.watch_connections enable row level security;
revoke all on public.watch_connections from anon, authenticated;

create table public.watch_oauth_states (
  state text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (provider in ('garmin', 'polar', 'coros')),
  code_verifier text,
  expires_at timestamptz not null default now() + interval '10 minutes'
);

create index watch_oauth_states_user_id_idx on public.watch_oauth_states (user_id);

alter table public.watch_oauth_states enable row level security;
revoke all on public.watch_oauth_states from anon, authenticated;

create table public.watch_workout_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_plan_workout_id uuid not null references public.user_plan_workouts (id) on delete cascade,
  provider text not null check (provider in ('garmin', 'polar', 'coros')),
  external_workout_id text not null,
  external_schedule_id text,
  sent_at timestamptz not null default now(),
  unique (user_plan_workout_id, provider)
);

create index watch_workout_exports_user_id_idx on public.watch_workout_exports (user_id);

alter table public.watch_workout_exports enable row level security;
revoke all on public.watch_workout_exports from anon, authenticated;

create or replace function public.my_watch_connections()
returns table (provider text, status text, last_sync_at timestamptz, connected_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select c.provider, c.status, c.last_sync_at, c.connected_at
  from public.watch_connections c
  where c.user_id = (select auth.uid());
$$;

revoke all on function public.my_watch_connections() from public, anon;
grant execute on function public.my_watch_connections() to authenticated;
