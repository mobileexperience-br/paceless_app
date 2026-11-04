alter table public.activities drop constraint if exists activities_speed_limit;

alter table public.activities
  add constraint activities_speed_limit
    check (duration_seconds = 0 or distance_meters is null or distance_meters / duration_seconds <= 12) not valid;
