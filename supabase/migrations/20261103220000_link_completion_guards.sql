create or replace function public.link_activity_to_plan_workout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.user_plan_workouts w
  set status = 'completed',
      activity_id = new.id,
      completed_at = new.ended_at
  from public.plan_workouts pw
  where w.id = new.user_plan_workout_id
    and w.user_id = new.user_id
    and pw.id = w.plan_workout_id
    and w.scheduled_date <= (now() at time zone 'America/Sao_Paulo')::date
    and w.status in ('scheduled', 'in_progress', 'paused', 'interrupted')
    and (
      (pw.kind = 'run' and new.type in ('run', 'walk'))
      or (pw.kind = 'strength' and new.type = 'strength')
    )
    and new.duration_seconds >= greatest(180, 0.5 * coalesce(pw.target_duration_minutes, 0) * 60);
  return new;
end;
$$;

revoke execute on function public.link_activity_to_plan_workout() from public, anon, authenticated;
