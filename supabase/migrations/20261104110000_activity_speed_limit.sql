alter table public.activities
  add constraint activities_speed_limit
    check (duration_seconds = 0 or distance_meters is null or distance_meters / duration_seconds <= 12);
