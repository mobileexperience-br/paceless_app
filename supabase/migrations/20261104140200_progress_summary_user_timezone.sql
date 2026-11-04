create or replace function public.user_timezone()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_timezone text;
begin
  select ns.timezone into v_timezone
  from public.notification_settings ns
  where ns.user_id = (select auth.uid());

  if v_timezone is null or not exists (select 1 from pg_timezone_names where name = v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;

  return v_timezone;
end;
$$;

revoke execute on function public.user_timezone() from public, anon;
grant execute on function public.user_timezone() to authenticated;

create or replace function public.get_progress_summary(p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_timezone text := public.user_timezone();
  v_start date;
  v_plan_start date;
  v_week jsonb;
  v_total jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone v_timezone)::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  v_start := (date_trunc('week', p_today))::date;

  select up.started_at
  into v_plan_start
  from public.user_plans up
  where up.user_id = v_user and up.status = 'active';

  select jsonb_build_object(
    'sessions', count(*),
    'distance_meters', coalesce(sum(distance_meters), 0),
    'duration_seconds', coalesce(sum(duration_seconds), 0)
  )
  into v_week
  from public.activities
  where user_id = v_user
    and (started_at at time zone v_timezone)::date between v_start and v_start + 6
    and (v_plan_start is null or (started_at at time zone v_timezone)::date >= v_plan_start);

  select jsonb_build_object(
    'sessions', count(*),
    'distance_meters', coalesce(sum(distance_meters), 0),
    'duration_seconds', coalesce(sum(duration_seconds), 0)
  )
  into v_total
  from public.activities
  where user_id = v_user;

  return jsonb_build_object('week_start', v_start, 'week', v_week, 'total', v_total);
end;
$$;
