create table public.app_traces (
  id bigint generated always as identity,
  created_at timestamptz not null default now(),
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
  error jsonb check (error is null or pg_column_size(error) <= 8192),
  primary key (id, created_at)
) partition by range (created_at);

create index app_traces_session_idx on public.app_traces (session_id, occurred_at);
create index app_traces_user_idx on public.app_traces (user_id, occurred_at desc);
create index app_traces_created_idx on public.app_traces (created_at);
create index app_traces_install_idx on public.app_traces (install_id, created_at);
create index app_traces_unlinked_idx on public.app_traces (install_id, created_at) where user_id is null;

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
  enabled boolean not null default true,
  default_level text not null default 'full' check (default_level in ('off', 'sampled', 'full')),
  sample_rate numeric not null default 1.0 check (sample_rate between 0 and 1),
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
     and created_at > now() - interval '24 hours';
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

create function public.maintain_app_traces_partitions()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_day date;
  v_name text;
  v_part record;
begin
  for v_day in select generate_series(v_today - 1, v_today + 3, interval '1 day')::date loop
    v_name := 'app_traces_p' || to_char(v_day, 'YYYYMMDD');
    if to_regclass('public.' || v_name) is null then
      execute format(
        'create table public.%I partition of public.app_traces for values from (%L) to (%L)',
        v_name,
        v_day::text || ' 00:00:00+00',
        (v_day + 1)::text || ' 00:00:00+00'
      );
      execute format('alter table public.%I enable row level security', v_name);
      execute format('revoke all on public.%I from anon, authenticated', v_name);
    end if;
  end loop;

  for v_part in
    select c.relname
      from pg_inherits i
      join pg_class c on c.oid = i.inhrelid
     where i.inhparent = 'public.app_traces'::regclass
       and c.relname ~ '^app_traces_p[0-9]{8}$'
       and to_date(substr(c.relname, 13), 'YYYYMMDD') <= v_today - 7
  loop
    execute format('drop table public.%I', v_part.relname);
  end loop;
end
$$;

revoke all on function public.maintain_app_traces_partitions() from public, anon, authenticated;

select public.maintain_app_traces_partitions();

create extension if not exists pg_cron;

select cron.schedule(
  'app-traces-partitions',
  '17 0 * * *',
  $$
    select public.maintain_app_traces_partitions();
    delete from cron.job_run_details where end_time < now() - interval '7 days';
  $$
);
