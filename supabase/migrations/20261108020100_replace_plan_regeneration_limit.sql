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
  v_resume_week smallint;
  v_resume_started date;
  v_new_workout uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  if p_force and exists (
    select 1 from public.user_plans
    where user_id = p_user and created_at > now() - interval '60 seconds'
  ) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  select up.id, pl.settings_hash
  into v_previous, v_previous_hash
  from public.user_plans up
  join public.plans pl on pl.id = up.plan_id
  where up.user_id = p_user and up.status = 'active';

  if v_previous is not null and not p_force and v_previous_hash = p_plan ->> 'settings_hash' then
    return v_previous;
  end if;

  if not p_force and (
    select count(*) from public.user_plans
    where user_id = p_user and created_at > now() - interval '1 hour'
  ) >= 10 then
    raise exception 'rate_limited' using errcode = 'P0001';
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
        left join public.activities a on a.id = upw.activity_id
        where v_previous is not null
          and upw.user_plan_id = v_previous
          and upw.scheduled_date = v_date
          and upw.status = 'completed'
          and (upw.activity_id is not null or upw.scheduled_date <= p_today)
          and pw.position = (v_workout ->> 'position')::smallint
          and pw.kind = v_workout ->> 'kind'
          and (
            upw.activity_id is null
            or (
              a.id is not null
              and ((pw.kind = 'run' and a.type in ('run', 'walk')) or (pw.kind = 'strength' and a.type = 'strength'))
              and a.duration_seconds >= greatest(180, 0.5 * coalesce(pw.target_duration_minutes, 0) * 60)
            )
          )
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
        )
        returning id into v_new_workout;

        if v_history_activity is not null then
          update public.activities
          set user_plan_workout_id = v_new_workout
          where id = v_history_activity;
        end if;
      end if;
    end loop;
  end loop;

  select w.week_number into v_resume_week
  from public.user_plan_workouts w
  where w.user_plan_id = v_user_plan
    and w.status = 'scheduled'
    and w.scheduled_date >= (date_trunc('week', p_today))::date
  order by w.scheduled_date
  limit 1;

  if v_resume_week is null then
    v_resume_week := 1;
  end if;

  select (date_trunc('week', min(w.scheduled_date)))::date into v_resume_started
  from public.user_plan_workouts w
  where w.user_plan_id = v_user_plan and w.week_number = v_resume_week;

  update public.user_plans
  set current_week = v_resume_week,
      current_attempt = 1,
      current_week_started_on = coalesce(v_resume_started, (date_trunc('week', p_start))::date)
  where id = v_user_plan;

  delete from public.plan_workouts
  where plan_week_id in (
    select pwk.id
    from public.plan_weeks pwk
    join public.plans pl on pl.id = pwk.plan_id
    where pl.owner_id = p_user
      and not exists (select 1 from public.user_plans up where up.plan_id = pl.id)
  );

  delete from public.plan_weeks
  where plan_id in (
    select pl.id
    from public.plans pl
    where pl.owner_id = p_user
      and not exists (select 1 from public.user_plans up where up.plan_id = pl.id)
  );

  delete from public.plans pl
  where pl.owner_id = p_user
    and not exists (select 1 from public.user_plans up where up.plan_id = pl.id);

  return v_user_plan;
end;
$$;

revoke execute on function public.replace_generated_plan(uuid, date, date, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.replace_generated_plan(uuid, date, date, boolean, jsonb) to service_role;
