create table public.app_traces (
  id bigint generated always as identity primary key,
  received_at timestamptz not null default now(),
  occurred_at timestamptz not null,
  session_id uuid not null,
  trace_id uuid,
  span_id text,
  parent_span_id text,
  user_id uuid references auth.users on delete cascade,
  install_id uuid not null,
  mode text not null default 'sampled' check (mode in ('sampled', 'full')),
  platform text not null check (platform in ('ios', 'android', 'web')),
  os_version text,
  device_model text,
  app_version text not null,
  runtime_version text,
  update_id text,
  kind text not null check (kind in ('ble', 'db', 'fn', 'nav', 'ui', 'error', 'lifecycle', 'log')),
  name text not null check (length(name) <= 80),
  level text not null default 'info' check (level in ('debug', 'info', 'warn', 'error')),
  duration_ms integer,
  payload jsonb not null default '{}' check (pg_column_size(payload) <= 8192),
  error jsonb check (error is null or pg_column_size(error) <= 8192)
);

create index app_traces_session_idx on public.app_traces (session_id, occurred_at);
create index app_traces_user_idx on public.app_traces (user_id, occurred_at desc);
create index app_traces_received_idx on public.app_traces (received_at);
create index app_traces_install_idx on public.app_traces (install_id, received_at);
create index app_traces_unlinked_idx on public.app_traces (install_id, received_at) where user_id is null;

alter table public.app_traces enable row level security;
revoke all on public.app_traces from anon, authenticated;

create table public.trace_overrides (
  user_id uuid primary key references auth.users on delete cascade,
  level text not null check (level in ('off', 'sampled', 'full')),
  expires_at timestamptz not null,
  note text
);

alter table public.trace_overrides enable row level security;
revoke all on public.trace_overrides from anon, authenticated;

create table public.trace_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  sample_rate numeric not null default 0.1 check (sample_rate between 0 and 1),
  max_events_per_session integer not null default 5000 check (max_events_per_session > 0)
);

alter table public.trace_config enable row level security;
revoke all on public.trace_config from anon, authenticated;
insert into public.trace_config default values;

create function public.link_install_traces(p_install_id uuid, p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.app_traces
     set user_id = p_user_id
   where install_id = p_install_id
     and user_id is null
     and received_at > now() - interval '24 hours';
$$;

revoke all on function public.link_install_traces(uuid, uuid) from public, anon, authenticated;
grant execute on function public.link_install_traces(uuid, uuid) to service_role;

create view public.trace_sessions
with (security_invoker = true) as
select session_id,
       user_id,
       min(app_version) as app_version,
       min(platform) as platform,
       max(mode) as mode,
       min(occurred_at) as started,
       max(occurred_at) as ended,
       count(*) as events,
       count(*) filter (where level = 'error') as errors
  from public.app_traces
 group by session_id, user_id;

revoke all on public.trace_sessions from anon, authenticated;

create extension if not exists pg_cron;

select cron.schedule(
  'app-traces-retention',
  '17 3 * * *',
  $$
    delete from public.app_traces
     where (mode = 'sampled' and received_at < now() - interval '14 days')
        or received_at < now() - interval '30 days';
    delete from cron.job_run_details where end_time < now() - interval '7 days';
  $$
);
