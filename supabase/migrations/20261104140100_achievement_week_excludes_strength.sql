-- Musculação (kind = 'strength') não conta para first_week_completed (DP-86).

create or replace function public.award_achievements_for_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan uuid;
  v_week smallint;
  v_attempt smallint;
  v_eligible int;
  v_completed int;
begin
  if new.source <> 'paceless' then
    return new;
  end if;

  insert into public.user_achievements (user_id, achievement_id, activity_id)
  select new.user_id, a.id, new.id
  from public.achievements a
  where a.code = 'first_workout'
    and new.duration_seconds >= 180
    and (new.type = 'strength' or new.distance_meters >= 200)
  on conflict (user_id, achievement_id) do nothing;

  if new.user_plan_workout_id is null then
    return new;
  end if;

  select user_plan_id, week_number, attempt
  into v_plan, v_week, v_attempt
  from public.user_plan_workouts
  where id = new.user_plan_workout_id
    and user_id = new.user_id
    and status = 'completed'
    and activity_id = new.id;

  if not found then
    return new;
  end if;

  select
    count(*) filter (where upw.status <> 'cancelled'),
    count(*) filter (where upw.status = 'completed')
  into v_eligible, v_completed
  from public.user_plan_workouts upw
  join public.plan_workouts pw on pw.id = upw.plan_workout_id
  where upw.user_plan_id = v_plan and upw.week_number = v_week and upw.attempt = v_attempt
    and pw.kind = 'run';

  if v_eligible > 0 and v_completed = v_eligible then
    insert into public.user_achievements (user_id, achievement_id, activity_id)
    select new.user_id, a.id, new.id
    from public.achievements a
    where a.code = 'first_week_completed'
    on conflict (user_id, achievement_id) do nothing;
  end if;

  return new;
end;
$$;

revoke execute on function public.award_achievements_for_activity() from public, anon, authenticated;
