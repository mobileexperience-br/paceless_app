create function public.resume_plan(p_today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_plan record;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  select id, current_week, current_week_started_on into v_plan
  from public.user_plans
  where user_id = v_user and status = 'active' and paused_at is not null;
  if not found then
    raise exception 'not_paused' using errcode = 'P0001';
  end if;

  update public.user_plan_workouts upw
  set scheduled_date = p_today + (upw.week_number - v_plan.current_week) * 7 + (w.day_of_week - 1)
  from public.plan_workouts w
  where w.id = upw.plan_workout_id and upw.user_plan_id = v_plan.id
    and upw.week_number >= v_plan.current_week and upw.status = 'scheduled'
    and greatest(v_plan.current_week_started_on, p_today) <> v_plan.current_week_started_on;

  update public.user_plans
  set paused_at = null, current_week_started_on = greatest(current_week_started_on, p_today)
  where id = v_plan.id;

  return public.plan_week_state(v_user, p_today);
end;
$$;

revoke execute on function public.resume_plan(date) from public, anon;
grant execute on function public.resume_plan(date) to authenticated;
