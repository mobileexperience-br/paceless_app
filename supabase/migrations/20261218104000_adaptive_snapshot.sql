create function public.adapt_due_users(p_today date)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select up.user_id
  from public.user_plans up
  cross join lateral (select public.plan_week_state(up.user_id, p_today) as s) st
  where up.status = 'active'
    and up.paused_at is null
    and (st.s ->> 'closed')::boolean
    and not exists (
      select 1 from public.plan_adjustments pa
      where pa.user_plan_id = up.id and pa.week_number = up.current_week
        and pa.attempt = up.current_attempt
    );
$$;

create function public.adapt_week_snapshot(p_user uuid, p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_state jsonb := public.plan_week_state(p_user, p_today);
  v_plan uuid;
  v_plan_id uuid;
  v_week smallint;
  v_attempt smallint;
begin
  if v_state is null then
    return null;
  end if;
  v_plan := (v_state ->> 'user_plan_id')::uuid;
  v_week := (v_state ->> 'current_week')::smallint;
  v_attempt := (v_state ->> 'current_attempt')::smallint;
  select plan_id into v_plan_id from public.user_plans where id = v_plan;

  return jsonb_build_object(
    'state', v_state,
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'status', upw.status,
        'target_seconds', w.target_duration_minutes * 60,
        'duration_seconds', a.duration_seconds,
        'perceived_effort', a.perceived_effort,
        'rpe', f.rpe,
        'completed_fraction', f.completed_fraction,
        'skip_reason', f.skip_reason
      ) order by upw.scheduled_date)
      from public.user_plan_workouts upw
      join public.plan_workouts w on w.id = upw.plan_workout_id
      left join public.activities a on a.id = upw.activity_id
      left join lateral (
        select sf.rpe, sf.completed_fraction, sf.skip_reason
        from public.session_feedback sf
        where sf.user_plan_workout_id = upw.id and not sf.pain_next_day
        order by sf.created_at desc limit 1
      ) f on true
      where upw.user_plan_id = v_plan and upw.week_number = v_week and upw.attempt = v_attempt
        and w.kind = 'run' and upw.status <> 'cancelled'
    ), '[]'::jsonb),
    'pain', (
      select jsonb_build_object(
        'max', coalesce(max(sf.pain_level), 0),
        'altered_gait', coalesce(bool_or(sf.pain_altered_gait and sf.pain_level > 0), false),
        'next_day', coalesce(bool_or(sf.pain_next_day and sf.pain_level > 0), false),
        'stopped', coalesce(bool_or(sf.pain_stopped and sf.pain_level > 0), false)
      )
      from public.session_feedback sf
      join public.user_plan_workouts upw on upw.id = sf.user_plan_workout_id
      where sf.user_id = p_user and upw.user_plan_id = v_plan
        and upw.week_number = v_week and upw.attempt = v_attempt
    ),
    'first_sessions', coalesce((
      select jsonb_agg(x.j order by x.completed_at)
      from (
        select upw.completed_at, jsonb_build_object(
          'target_seconds', w.target_duration_minutes * 60,
          'duration_seconds', a.duration_seconds,
          'perceived_effort', a.perceived_effort,
          'rpe', (select sf.rpe from public.session_feedback sf
                  where sf.user_plan_workout_id = upw.id and sf.rpe is not null
                  order by sf.created_at desc limit 1),
          'pain_level', coalesce((select max(sf.pain_level) from public.session_feedback sf
                  where sf.user_plan_workout_id = upw.id), 0)
        ) as j
        from public.user_plan_workouts upw
        join public.plan_workouts w on w.id = upw.plan_workout_id
        left join public.activities a on a.id = upw.activity_id
        where upw.user_plan_id = v_plan and upw.status = 'completed' and w.kind = 'run'
        order by upw.completed_at
        limit 2
      ) x
    ), '[]'::jsonb),
    'sessions_observed_total', (
      select count(*) from public.user_plan_workouts upw
      join public.plan_workouts w on w.id = upw.plan_workout_id
      where upw.user_plan_id = v_plan and upw.status = 'completed' and w.kind = 'run'
    ),
    'days_since_last_run', (
      select p_today - max((a.started_at at time zone 'America/Sao_Paulo')::date)
      from public.activities a where a.user_id = p_user and a.type in ('run', 'walk')
    ),
    'longest_30d_seconds', (
      select max(a.duration_seconds) from public.activities a
      where a.user_id = p_user and a.type in ('run', 'walk') and a.started_at >= p_today - 30
    ),
    'next_week_longest_seconds', (
      select max(w.target_duration_minutes) * 60
      from public.plan_weeks pw join public.plan_workouts w on w.plan_week_id = pw.id
      where pw.plan_id = v_plan_id and pw.week_number = v_week + 1 and w.kind = 'run'
    ),
    'week_one_longest_seconds', (
      select max(w.target_duration_minutes) * 60
      from public.plan_weeks pw join public.plan_workouts w on w.plan_week_id = pw.id
      where pw.plan_id = v_plan_id and pw.week_number = 1 and w.kind = 'run'
    )
  );
end;
$$;

revoke execute on function public.adapt_due_users(date) from public, anon, authenticated;
revoke execute on function public.adapt_week_snapshot(uuid, date) from public, anon, authenticated;
grant execute on function public.adapt_due_users(date) to service_role;
grant execute on function public.adapt_week_snapshot(uuid, date) to service_role;
