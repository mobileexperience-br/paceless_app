create or replace function public.replace_generated_plan(
  p_user uuid,
  p_start date,
  p_today date,
  p_force boolean,
  p_plan jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_previous uuid;
  v_previous_hash text;
  v_plan uuid;
  v_user_plan uuid;
  v_week jsonb;
  v_workout jsonb;
  v_week_id uuid;
  v_workout_id uuid;
  v_date date;
  v_history_status text;
  v_history_activity uuid;
  v_history_completed timestamptz;
  v_previous_week smallint;
  v_previous_started date;
  v_weeks smallint;
  v_resume_week smallint;
  v_resume_started date;
  v_window_start date;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  select up.id, pl.settings_hash, up.current_week, up.current_week_started_on
  into v_previous, v_previous_hash, v_previous_week, v_previous_started
  from public.user_plans up
  join public.plans pl on pl.id = up.plan_id
  where up.user_id = p_user and up.status = 'active';

  if v_previous is not null and not p_force and v_previous_hash = p_plan ->> 'settings_hash' then
    return v_previous;
  end if;

  if v_previous is not null then
    update public.user_plan_workouts
    set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
    where user_plan_id = v_previous and status in ('in_progress', 'paused');

    delete from public.user_plan_workouts
    where user_plan_id = v_previous and status = 'scheduled' and scheduled_date >= p_today;

    update public.user_plans
    set status = 'cancelled'
    where id = v_previous;
  end if;

  v_weeks := jsonb_array_length(p_plan -> 'weeks')::smallint;

  insert into public.plans (
    owner_id, name, description, goal, level, weeks, sessions_per_week,
    is_premium, settings_hash, generator_version, tier, full_weeks
  )
  values (
    p_user,
    p_plan ->> 'name',
    p_plan ->> 'description',
    p_plan ->> 'goal',
    p_plan ->> 'level',
    jsonb_array_length(p_plan -> 'weeks'),
    (p_plan ->> 'sessions_per_week')::smallint,
    p_plan ->> 'tier' = 'full',
    p_plan ->> 'settings_hash',
    (p_plan ->> 'generator_version')::smallint,
    p_plan ->> 'tier',
    (p_plan ->> 'full_weeks')::smallint
  )
  returning id into v_plan;

  insert into public.user_plans (user_id, plan_id, started_at)
  values (p_user, v_plan, p_start)
  returning id into v_user_plan;

  for v_week in select value from jsonb_array_elements(p_plan -> 'weeks') loop
    insert into public.plan_weeks (plan_id, week_number, title)
    values (v_plan, (v_week ->> 'week_number')::smallint, v_week ->> 'title')
    returning id into v_week_id;

    for v_workout in select value from jsonb_array_elements(v_week -> 'workouts') loop
      insert into public.plan_workouts (
        plan_week_id, day_of_week, position, title, description, kind, intensity, zone,
        target_duration_minutes, target_distance_meters, steps
      )
      values (
        v_week_id,
        (v_workout ->> 'day_of_week')::smallint,
        (v_workout ->> 'position')::smallint,
        v_workout ->> 'title',
        v_workout ->> 'description',
        v_workout ->> 'kind',
        v_workout ->> 'intensity',
        (v_workout ->> 'zone')::smallint,
        (v_workout ->> 'target_duration_minutes')::int,
        (v_workout ->> 'target_distance_meters')::numeric,
        coalesce(v_workout -> 'steps', '[]'::jsonb)
      )
      returning id into v_workout_id;

      if v_workout ->> 'kind' <> 'rest' then
        v_date := (v_workout ->> 'scheduled_date')::date;

        select upw.status, upw.activity_id, upw.completed_at
        into v_history_status, v_history_activity, v_history_completed
        from public.user_plan_workouts upw
        join public.plan_workouts pw on pw.id = upw.plan_workout_id
        where v_previous is not null
          and upw.user_plan_id = v_previous
          and upw.scheduled_date = v_date
          and upw.status = 'completed'
          and pw.position = (v_workout ->> 'position')::smallint
          and pw.kind = v_workout ->> 'kind'
        limit 1;

        insert into public.user_plan_workouts (
          user_id, user_plan_id, plan_workout_id, scheduled_date, status, activity_id, completed_at, week_number
        )
        values (
          p_user,
          v_user_plan,
          v_workout_id,
          v_date,
          coalesce(v_history_status, 'scheduled'),
          v_history_activity,
          v_history_completed,
          (v_week ->> 'week_number')::smallint
        );
      end if;
    end loop;
  end loop;

  v_window_start := coalesce(v_previous_started, (date_trunc('week', p_start))::date);

  select w.week_number into v_resume_week
  from public.user_plan_workouts w
  where w.user_plan_id = v_user_plan
    and w.scheduled_date between v_window_start and v_window_start + 6
  order by (w.week_number = coalesce(v_previous_week, 0)) desc, w.week_number
  limit 1;

  if v_resume_week is null then
    v_resume_week := 1;
    select (date_trunc('week', min(w.scheduled_date)))::date into v_resume_started
    from public.user_plan_workouts w
    where w.user_plan_id = v_user_plan and w.week_number = 1;
  else
    v_resume_started := v_window_start;
  end if;

  update public.user_plans
  set current_week = v_resume_week,
      current_attempt = 1,
      current_week_started_on = coalesce(v_resume_started, (date_trunc('week', p_start))::date)
  where id = v_user_plan;

  return v_user_plan;
end;
$$;

revoke execute on function public.replace_generated_plan(uuid, date, date, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.replace_generated_plan(uuid, date, date, boolean, jsonb) to service_role;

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
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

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
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;

  if v_plan_status <> 'active' then
    raise exception 'plan_not_active' using errcode = 'P0001';
  end if;

  if v_status = p_to then
    return v_status;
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
        started_at = coalesce(started_at, now()),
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

create or replace function public.get_progress_summary(p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_start date;
  v_week jsonb;
  v_total jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  v_start := (date_trunc('week', p_today))::date;

  select jsonb_build_object(
    'sessions', count(*),
    'distance_meters', coalesce(sum(distance_meters), 0),
    'duration_seconds', coalesce(sum(duration_seconds), 0)
  )
  into v_week
  from public.activities
  where user_id = v_user
    and (started_at at time zone 'America/Sao_Paulo')::date between v_start and v_start + 6;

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

revoke execute on function public.get_progress_summary(date) from public, anon;
grant execute on function public.get_progress_summary(date) to authenticated;
