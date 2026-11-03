do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;

revoke execute on function public.enroll_in_plan(uuid, date) from authenticated;

revoke update on public.profiles from authenticated;
grant update (
  name, goal, level, days_per_week, strength, onboarding_completed_at, updated_at,
  distance_unit, theme, avatar_path, training_days, max_heart_rate
) on public.profiles to authenticated;
