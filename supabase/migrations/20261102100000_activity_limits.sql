alter table public.activities drop constraint if exists activities_duration_limit_check;
alter table public.activities drop constraint if exists activities_distance_limit_check;
alter table public.activities drop constraint if exists activities_started_not_future_check;

alter table public.activities
  add constraint activities_duration_limit_check check (duration_seconds <= 172800) not valid,
  add constraint activities_distance_limit_check check (distance_meters <= 1000000) not valid,
  add constraint activities_started_not_future_check check (started_at <= now() + interval '1 day') not valid;
