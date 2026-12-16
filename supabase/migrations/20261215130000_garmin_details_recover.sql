create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.watch_backfill_attempts (
  activity_id uuid primary key references public.activities (id) on delete cascade,
  attempts smallint not null default 0,
  last_attempt_at timestamptz not null default now(),
  last_outcome text
);

alter table public.watch_backfill_attempts enable row level security;
revoke all on public.watch_backfill_attempts from anon, authenticated;

create or replace function public.garmin_details_candidates(p_max_users integer)
returns table (activity_id uuid, user_id uuid, started_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  with missing as (
    select a.id, a.user_id, a.started_at
    from public.activities a
    left join public.watch_backfill_attempts w on w.activity_id = a.id
    where a.source = 'garmin'
      and a.started_at > now() - interval '30 days'
      and a.route is null
      and not exists (select 1 from public.activity_samples s where s.activity_id = a.id)
      and coalesce(w.attempts, 0) < 3
      and (w.last_attempt_at is null or w.last_attempt_at < now() - interval '6 hours')
  ),
  users as (
    select m.user_id
    from missing m
    join public.watch_connections c on c.user_id = m.user_id and c.provider = 'garmin' and c.status = 'active'
    group by m.user_id
    order by min(m.started_at)
    limit greatest(p_max_users, 0)
  )
  select m.id, m.user_id, m.started_at from missing m join users u on u.user_id = m.user_id;
$$;

create or replace function public.record_backfill_attempts(p_activity_ids uuid[], p_outcome text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.watch_backfill_attempts (activity_id, attempts, last_attempt_at, last_outcome)
  select id, 1, now(), p_outcome from unnest(p_activity_ids) as id
  on conflict (activity_id) do update
    set attempts = public.watch_backfill_attempts.attempts + 1,
        last_attempt_at = now(),
        last_outcome = excluded.last_outcome;
$$;

revoke all on function public.garmin_details_candidates(integer) from public, anon, authenticated;
revoke all on function public.record_backfill_attempts(uuid[], text) from public, anon, authenticated;
grant execute on function public.garmin_details_candidates(integer) to service_role;
grant execute on function public.record_backfill_attempts(uuid[], text) to service_role;

select cron.schedule(
  'watch-details-recover-hourly',
  '17 * * * *',
  $$
  select net.http_post(
    url := u.decrypted_secret || '/functions/v1/watch-details-recover',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-recover-secret', s.decrypted_secret
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
  from vault.decrypted_secrets u, vault.decrypted_secrets s
  where u.name = 'project_url' and s.name = 'watch_details_recover_secret'
    and u.decrypted_secret <> '' and s.decrypted_secret <> '';
  $$
);
