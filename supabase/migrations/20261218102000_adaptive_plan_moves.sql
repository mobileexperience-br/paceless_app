create function public._advance_plan_week_for(p_user uuid, p_today date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb := public.plan_week_state(p_user, p_today);
  v_user_plan uuid := (v_state ->> 'user_plan_id')::uuid;
  v_week smallint := (v_state ->> 'current_week')::smallint;
  v_attempt smallint := (v_state ->> 'current_attempt')::smallint;
  v_next_attempt smallint;
  v_start date;
begin
  update public.user_plan_workouts
  set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
  where user_plan_id = v_user_plan and week_number = v_week and attempt = v_attempt
    and status in ('in_progress', 'paused');

  if (v_state ->> 'is_last_week')::boolean then
    update public.user_plans set status = 'completed' where id = v_user_plan;
    return;
  end if;

  v_start := public.plan_next_week_start((v_state ->> 'week_started_on')::date, p_today);

  select coalesce(max(attempt), 1) into v_next_attempt
  from public.user_plan_workouts
  where user_plan_id = v_user_plan and week_number = v_week + 1 and status = 'scheduled';

  update public.user_plan_workouts upw
  set scheduled_date = v_start + (upw.week_number - (v_week + 1)) * 7 + (w.day_of_week - 1)
  from public.plan_workouts w
  where w.id = upw.plan_workout_id
    and upw.user_plan_id = v_user_plan
    and upw.week_number > v_week
    and upw.status = 'scheduled';

  update public.user_plans
  set current_week = v_week + 1, current_attempt = v_next_attempt, current_week_started_on = v_start
  where id = v_user_plan;
end;
$$;

create function public._repeat_plan_week_for(p_user uuid, p_today date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb := public.plan_week_state(p_user, p_today);
  v_user_plan uuid := (v_state ->> 'user_plan_id')::uuid;
  v_week smallint := (v_state ->> 'current_week')::smallint;
  v_attempt smallint := (v_state ->> 'current_attempt')::smallint;
  v_start date := public.plan_next_week_start((v_state ->> 'week_started_on')::date, p_today);
  v_new_attempt smallint;
begin
  select greatest(coalesce(max(attempt), 0), v_attempt) + 1 into v_new_attempt
  from public.user_plan_workouts
  where user_plan_id = v_user_plan and week_number = v_week;

  update public.user_plan_workouts
  set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
  where user_plan_id = v_user_plan and week_number = v_week and attempt = v_attempt
    and status in ('in_progress', 'paused');

  insert into public.user_plan_workouts (
    user_id, user_plan_id, plan_workout_id, scheduled_date, status, week_number, attempt
  )
  select p_user, v_user_plan, upw.plan_workout_id, v_start + (w.day_of_week - 1),
         'scheduled', v_week, v_new_attempt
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
  set current_attempt = v_new_attempt, current_week_started_on = v_start
  where id = v_user_plan;
end;
$$;

create function public._step_back_plan_week_for(p_user uuid, p_today date, p_steps int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb := public.plan_week_state(p_user, p_today);
  v_user_plan uuid := (v_state ->> 'user_plan_id')::uuid;
  v_week smallint := (v_state ->> 'current_week')::smallint;
  v_attempt smallint := (v_state ->> 'current_attempt')::smallint;
  v_target smallint := greatest(1, v_week - greatest(p_steps, 1));
  v_start date := public.plan_next_week_start((v_state ->> 'week_started_on')::date, p_today);
  v_target_attempt smallint;
begin
  if v_target = v_week then
    perform public._repeat_plan_week_for(p_user, p_today);
    return;
  end if;

  update public.user_plan_workouts
  set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
  where user_plan_id = v_user_plan and week_number = v_week and attempt = v_attempt
    and status in ('in_progress', 'paused');

  update public.user_plan_workouts
  set status = 'cancelled'
  where user_plan_id = v_user_plan and week_number between v_target and v_week
    and status = 'scheduled';

  insert into public.user_plan_workouts (
    user_id, user_plan_id, plan_workout_id, scheduled_date, status, week_number, attempt
  )
  select p_user, v_user_plan, w.id, v_start + (pw.week_number - v_target) * 7 + (w.day_of_week - 1),
         'scheduled', pw.week_number,
         coalesce((
           select max(x.attempt) from public.user_plan_workouts x
           where x.user_plan_id = v_user_plan and x.week_number = pw.week_number
         ), 0) + 1
  from public.user_plans up
  join public.plan_weeks pw on pw.plan_id = up.plan_id
  join public.plan_workouts w on w.plan_week_id = pw.id
  where up.id = v_user_plan and pw.week_number between v_target and v_week;

  update public.user_plan_workouts upw
  set scheduled_date = v_start + (upw.week_number - v_target) * 7 + (w.day_of_week - 1)
  from public.plan_workouts w
  where w.id = upw.plan_workout_id
    and upw.user_plan_id = v_user_plan
    and upw.week_number > v_week
    and upw.status = 'scheduled';

  select coalesce(max(attempt), 1) into v_target_attempt
  from public.user_plan_workouts
  where user_plan_id = v_user_plan and week_number = v_target;

  update public.user_plans
  set current_week = v_target, current_attempt = v_target_attempt, current_week_started_on = v_start
  where id = v_user_plan;
end;
$$;

revoke execute on function public._advance_plan_week_for(uuid, date) from public, anon, authenticated;
revoke execute on function public._repeat_plan_week_for(uuid, date) from public, anon, authenticated;
revoke execute on function public._step_back_plan_week_for(uuid, date, int) from public, anon, authenticated;
