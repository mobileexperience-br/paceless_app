create or replace function public.repeat_plan_week(p_today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_state jsonb;
  v_user_plan uuid;
  v_week smallint;
  v_attempt smallint;
  v_start date;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or not isfinite(p_today) or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  v_state := public.plan_week_state(v_user, p_today);
  if v_state is null then
    raise exception 'plan_not_found' using errcode = 'P0002';
  end if;
  if not (v_state ->> 'can_repeat')::boolean then
    raise exception 'cannot_repeat:not_closed' using errcode = 'P0001';
  end if;

  v_user_plan := (v_state ->> 'user_plan_id')::uuid;
  v_week := (v_state ->> 'current_week')::smallint;
  v_attempt := (v_state ->> 'current_attempt')::smallint;
  v_start := public.plan_next_week_start((v_state ->> 'week_started_on')::date, p_today);

  update public.user_plan_workouts
  set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
  where user_plan_id = v_user_plan and week_number = v_week and attempt = v_attempt
    and status in ('in_progress', 'paused');

  insert into public.user_plan_workouts (
    user_id, user_plan_id, plan_workout_id, scheduled_date, status, week_number, attempt
  )
  select v_user, v_user_plan, upw.plan_workout_id, v_start + (w.day_of_week - 1),
         'scheduled', v_week, v_attempt + 1
  from public.user_plan_workouts upw
  join public.plan_workouts w on w.id = upw.plan_workout_id
  where upw.user_plan_id = v_user_plan and upw.week_number = v_week and upw.attempt = v_attempt
    and upw.status <> 'cancelled';

  update public.user_plan_workouts upw
  set scheduled_date = v_start + (upw.week_number - v_week) * 7 + (w.day_of_week - 1)
  from public.plan_workouts w
  where w.id = upw.plan_workout_id
    and upw.user_plan_id = v_user_plan
    and upw.week_number > v_week
    and upw.status = 'scheduled';

  update public.user_plans
  set current_attempt = v_attempt + 1, current_week_started_on = v_start
  where id = v_user_plan;

  return public.plan_week_state(v_user, p_today);
end;
$$;

revoke execute on function public.repeat_plan_week(date) from public, anon;
grant execute on function public.repeat_plan_week(date) to authenticated;
