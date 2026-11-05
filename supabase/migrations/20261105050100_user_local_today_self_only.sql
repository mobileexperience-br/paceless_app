drop policy if exists "activities_insert_own" on public.activities;

drop function if exists public.user_local_today(uuid);

create or replace function public.user_local_today()
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_timezone text;
begin
  select ns.timezone into v_timezone
  from public.notification_settings ns
  where ns.user_id = (select auth.uid());

  if v_timezone is null or not exists (select 1 from pg_timezone_names where name = v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;

  return (now() at time zone v_timezone)::date;
end;
$$;

revoke execute on function public.user_local_today() from public, anon;
grant execute on function public.user_local_today() to authenticated;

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
        and w.scheduled_date <= public.user_local_today()
        and w.status in ('scheduled', 'in_progress', 'paused', 'interrupted')
    ))
  );
