alter table public.activities
  add constraint activities_ended_not_future
    check (ended_at <= now() + interval '1 day'),
  add constraint activities_started_after_2000
    check (started_at >= timestamptz '2000-01-01 00:00:00+00'),
  add constraint activities_duration_within_window
    check (duration_seconds <= extract(epoch from (ended_at - started_at)) + 60),
  add constraint activities_pace_coherent
    check (
      avg_pace_seconds_per_km is null
      or (
        distance_meters > 0
        and avg_pace_seconds_per_km between 60 and 3600
        and abs(avg_pace_seconds_per_km * distance_meters / 1000 - duration_seconds)
          <= greatest(5, duration_seconds * 0.1)
      )
    );

create function public.validate_notification_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if char_length(new.timezone) > 64
    or not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid timezone' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger notification_settings_validate_timezone
  before insert or update of timezone on public.notification_settings
  for each row execute function public.validate_notification_timezone();

alter table public.push_tokens
  add constraint push_tokens_device_id_length check (char_length(device_id) <= 256);

create function public.text_items_within_length(p_items text[], p_max integer)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select not exists (select 1 from unnest(p_items) as item where char_length(item) > p_max);
$$;

alter table public.anamnesis
  add constraint anamnesis_items_length
    check (
      public.text_items_within_length(restrictions, 200)
      and public.text_items_within_length(conditions, 200)
    );

alter table public.activity_samples
  add constraint activity_samples_t_offset_max check (t_offset_s <= 172800);

alter table public.meals
  add constraint meals_meal_date_min check (meal_date >= date '2000-01-01');

create or replace function public.register_push_token(p_token text, p_platform text, p_device_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[.+\]$' then
    raise exception 'invalid push token' using errcode = '22023';
  end if;

  if p_platform is null or p_platform not in ('ios', 'android') then
    raise exception 'invalid platform' using errcode = '22023';
  end if;

  if char_length(p_device_id) > 256 then
    raise exception 'invalid device id' using errcode = '22023';
  end if;

  insert into public.push_tokens (user_id, expo_token, platform, device_id)
  values (v_user, p_token, p_platform, p_device_id)
  on conflict (expo_token) do update
  set user_id = excluded.user_id,
      platform = excluded.platform,
      device_id = excluded.device_id,
      updated_at = now();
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
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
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
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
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
  v_plan_start date;
  v_week jsonb;
  v_total jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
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
    and (started_at at time zone 'America/Sao_Paulo')::date between v_start and v_start + 6
    and (v_plan_start is null or (started_at at time zone 'America/Sao_Paulo')::date >= v_plan_start);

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
