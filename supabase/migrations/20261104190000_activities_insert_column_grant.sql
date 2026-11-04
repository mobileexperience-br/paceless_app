revoke insert on public.activities from authenticated, anon;

grant insert (
  id,
  user_id,
  type,
  started_at,
  ended_at,
  duration_seconds,
  distance_meters,
  avg_pace_seconds_per_km,
  route,
  splits,
  user_plan_workout_id,
  source,
  external_id,
  source_name,
  avg_heart_rate,
  max_heart_rate,
  perceived_effort
) on public.activities to authenticated;
