create or replace function public.plan_week_state(p_user uuid, p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_plan uuid;
  v_week smallint;
  v_attempt smallint;
  v_started date;
  v_available smallint;
  v_full smallint;
  v_tier text;
  v_eligible int;
  v_completed int;
  v_open int;
  v_closed boolean;
  v_minimum int;
  v_locked boolean;
  v_reason text;
begin
  select up.id, up.current_week, up.current_attempt, up.current_week_started_on,
         pl.weeks, coalesce(pl.full_weeks, pl.weeks), coalesce(pl.tier, 'full')
  into v_user_plan, v_week, v_attempt, v_started, v_available, v_full, v_tier
  from public.user_plans up
  join public.plans pl on pl.id = up.plan_id
  where up.user_id = p_user and up.status = 'active';

  if not found then
    return null;
  end if;

  select
    count(*) filter (where status <> 'cancelled'),
    count(*) filter (where status = 'completed'),
    count(*) filter (where status in ('scheduled', 'in_progress', 'paused'))
  into v_eligible, v_completed, v_open
  from public.user_plan_workouts
  where user_plan_id = v_user_plan and week_number = v_week and attempt = v_attempt;

  v_closed := coalesce(p_today > v_started + 6 or (v_eligible > 0 and v_open = 0), false);
  v_minimum := ceil(v_eligible * 2 / 3.0)::int;
  v_locked := v_week >= v_available and v_available < v_full;

  v_reason := case
    when not v_closed then 'not_closed'
    when v_completed < v_minimum then 'below_minimum'
    when v_locked then 'locked'
    else null
  end;

  return jsonb_build_object(
    'user_plan_id', v_user_plan,
    'current_week', v_week,
    'current_attempt', v_attempt,
    'week_started_on', v_started,
    'week_ends_on', v_started + 6,
    'available_weeks', v_available,
    'full_weeks', v_full,
    'eligible', v_eligible,
    'completed', v_completed,
    'minimum', v_minimum,
    'adherence', case when v_eligible = 0 then null else round(v_completed::numeric / v_eligible, 4) end,
    'closed', coalesce(v_closed, false),
    'can_advance', v_reason is null,
    'can_repeat', coalesce(v_closed, false),
    'is_last_week', v_week >= v_full,
    'block_reason', v_reason
  );
end;
$$;

create or replace function public.get_plan_week_status(p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;
  return public.plan_week_state(auth.uid(), p_today);
end;
$$;

create or replace function public.advance_plan_week(p_today date)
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
  if p_today is null or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  v_state := public.plan_week_state(v_user, p_today);
  if v_state is null then
    raise exception 'plan_not_found' using errcode = 'P0002';
  end if;
  if not (v_state ->> 'can_advance')::boolean then
    raise exception 'cannot_advance:%', v_state ->> 'block_reason' using errcode = 'P0001';
  end if;

  v_user_plan := (v_state ->> 'user_plan_id')::uuid;
  v_week := (v_state ->> 'current_week')::smallint;
  v_attempt := (v_state ->> 'current_attempt')::smallint;

  update public.user_plan_workouts
  set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
  where user_plan_id = v_user_plan and week_number = v_week and attempt = v_attempt
    and status in ('in_progress', 'paused');

  if (v_state ->> 'is_last_week')::boolean then
    update public.user_plans set status = 'completed' where id = v_user_plan;
    return null;
  end if;

  v_start := public.plan_next_week_start((v_state ->> 'week_started_on')::date, p_today);

  update public.user_plan_workouts upw
  set scheduled_date = v_start + (upw.week_number - (v_week + 1)) * 7 + (w.day_of_week - 1)
  from public.plan_workouts w
  where w.id = upw.plan_workout_id
    and upw.user_plan_id = v_user_plan
    and upw.week_number > v_week
    and upw.status = 'scheduled';

  update public.user_plans
  set current_week = v_week + 1, current_attempt = 1, current_week_started_on = v_start
  where id = v_user_plan;

  return public.plan_week_state(v_user, p_today);
end;
$$;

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
  if p_today is null or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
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
