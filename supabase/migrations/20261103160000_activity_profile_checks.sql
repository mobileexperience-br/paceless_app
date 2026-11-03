alter table public.activities
  drop constraint if exists activities_heart_rate_order_check,
  drop constraint if exists activities_avg_pace_limit_check;

alter table public.profiles
  drop constraint if exists profiles_training_days_valid_check;

alter table public.activities
  add constraint activities_heart_rate_order_check check (avg_heart_rate is null or max_heart_rate is null or avg_heart_rate <= max_heart_rate) not valid,
  add constraint activities_avg_pace_limit_check check (avg_pace_seconds_per_km is null or avg_pace_seconds_per_km <= 3600) not valid;

create or replace function public.training_days_are_valid(days smallint[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select cardinality(days) <= 7
    and cardinality(days) = (select count(distinct day) from unnest(days) as day)
$$;

alter table public.profiles
  add constraint profiles_training_days_valid_check check (public.training_days_are_valid(training_days)) not valid;

do $$
begin
  if exists (select 1 from public.activities where distance_meters > 1000000)
    or exists (select 1 from public.activities where duration_seconds > 172800)
    or exists (select 1 from public.activities where started_at > now() + interval '1 day')
    or exists (select 1 from public.activities where avg_heart_rate > max_heart_rate)
    or exists (select 1 from public.activities where avg_pace_seconds_per_km > 3600) then
    raise exception 'existing activities violate pending checks';
  end if;
  if exists (select 1 from public.profiles where not public.training_days_are_valid(training_days)) then
    raise exception 'existing profiles violate training_days check';
  end if;
end
$$;

alter table public.activities
  validate constraint activities_distance_limit_check,
  validate constraint activities_duration_limit_check,
  validate constraint activities_started_not_future_check,
  validate constraint activities_heart_rate_order_check,
  validate constraint activities_avg_pace_limit_check;

alter table public.profiles
  validate constraint profiles_training_days_valid_check;
