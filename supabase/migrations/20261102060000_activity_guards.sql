alter table public.activities
  add constraint activities_ended_after_started_check check (ended_at >= started_at);

drop policy "activities_insert_own" on public.activities;

create policy "activities_insert_own" on public.activities for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and (user_plan_workout_id is null or exists (
      select 1
      from public.user_plan_workouts w
      join public.user_plans up on up.id = w.user_plan_id
      where w.id = user_plan_workout_id
        and w.user_id = (select auth.uid())
        and up.status = 'active'
        and w.week_number = up.current_week
        and w.attempt = up.current_attempt
        and w.status in ('scheduled', 'in_progress', 'paused', 'interrupted')
    ))
  );
