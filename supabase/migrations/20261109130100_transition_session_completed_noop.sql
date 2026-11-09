create or replace function public.transition_plan_session(p_session uuid, p_to text, p_reason text default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_status text;
  v_week smallint;
  v_attempt smallint;
  v_scheduled date;
  v_current_week smallint;
  v_current_attempt smallint;
  v_current_started date;
  v_plan_status text;
  v_timezone text;
  v_today date;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select ns.timezone into v_timezone
  from public.notification_settings ns
  where ns.user_id = v_user;

  if v_timezone is null or not exists (select 1 from pg_timezone_names where name = v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;

  v_today := (now() at time zone v_timezone)::date;

  if p_to = 'in_progress' then
    perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));
  end if;

  select upw.status, upw.week_number, upw.attempt, upw.scheduled_date,
         up.current_week, up.current_attempt, up.current_week_started_on, up.status
  into v_status, v_week, v_attempt, v_scheduled, v_current_week, v_current_attempt, v_current_started, v_plan_status
  from public.user_plan_workouts upw
  join public.user_plans up on up.id = upw.user_plan_id
  where upw.id = p_session and upw.user_id = v_user
  for update of upw;

  if not found then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;

  if v_plan_status <> 'active' then
    raise exception 'plan_not_active' using errcode = 'P0001';
  end if;

  if v_status = p_to then
    return v_status;
  end if;

  if p_to = 'in_progress' and v_scheduled > v_today then
    raise exception 'session_not_current' using errcode = 'P0001';
  end if;

  if p_to = 'in_progress' and v_status in ('scheduled', 'interrupted') then
    if v_week <> v_current_week or v_attempt <> v_current_attempt or v_scheduled > v_current_started + 6 then
      raise exception 'session_not_current' using errcode = 'P0001';
    end if;
    update public.user_plan_workouts
    set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
    where user_id = v_user and id <> p_session and status = 'in_progress';
    update public.user_plan_workouts
    set status = 'in_progress',
        started_at = case when v_status = 'interrupted' then now() else coalesce(started_at, now()) end,
        interrupted_at = null,
        interruption_reason = null
    where id = p_session;
  elsif p_to = 'in_progress' and v_status = 'paused' then
    update public.user_plan_workouts
    set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
    where user_id = v_user and id <> p_session and status = 'in_progress';
    update public.user_plan_workouts set status = 'in_progress' where id = p_session;
  elsif p_to = 'paused' and v_status = 'in_progress' then
    update public.user_plan_workouts set status = 'paused' where id = p_session;
  elsif p_to = 'interrupted' and v_status = 'completed' then
    return v_status;
  elsif p_to = 'interrupted' and v_status in ('in_progress', 'paused') and p_reason = 'discarded'
    and exists (
      select 1 from public.activities a
      where a.user_plan_workout_id = p_session and a.user_id = v_user
    ) then
    update public.user_plan_workouts
    set status = 'scheduled', started_at = null, interrupted_at = null, interruption_reason = null
    where id = p_session;
    return 'scheduled';
  elsif p_to = 'interrupted' and v_status in ('in_progress', 'paused')
    and p_reason in ('discarded', 'too_short') then
    update public.user_plan_workouts
    set status = 'interrupted', interrupted_at = now(), interruption_reason = p_reason
    where id = p_session;
  else
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;

  return p_to;
end;
$$;
