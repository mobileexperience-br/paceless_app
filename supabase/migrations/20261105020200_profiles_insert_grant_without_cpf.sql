revoke insert on public.profiles from authenticated;

grant insert (
  id,
  name,
  goal,
  level,
  days_per_week,
  strength,
  onboarding_completed_at,
  created_at,
  distance_unit,
  theme,
  avatar_path,
  training_days,
  max_heart_rate,
  birth_date,
  sex,
  height_cm,
  weight_kg
) on public.profiles to authenticated;
