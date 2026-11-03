alter table public.activities
  add constraint activities_avg_pace_positive_check check (avg_pace_seconds_per_km is null or avg_pace_seconds_per_km > 0);

alter table public.profiles
  add constraint profiles_name_length_check check (name is null or char_length(name) <= 80);

drop policy "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and (avatar_path is null or starts_with(avatar_path, (select auth.uid())::text || '/'))
  );

drop policy "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (
    (select auth.uid()) = id
    and (avatar_path is null or starts_with(avatar_path, (select auth.uid())::text || '/'))
  );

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
        and w.scheduled_date <= (now() at time zone 'America/Sao_Paulo')::date
        and w.status in ('scheduled', 'in_progress', 'paused', 'interrupted')
    ))
  );

create or replace function public.link_activity_to_plan_workout()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.user_plan_workouts
  set status = 'completed',
      activity_id = new.id,
      completed_at = new.ended_at
  where id = new.user_plan_workout_id
    and user_id = new.user_id
    and scheduled_date <= (now() at time zone 'America/Sao_Paulo')::date
    and status in ('scheduled', 'in_progress', 'paused', 'interrupted');
  return new;
end;
$$;

with ranked as (
  select id, row_number() over (partition by user_id order by started_at desc nulls last, id) as rn
  from public.user_plan_workouts
  where status = 'in_progress'
)
update public.user_plan_workouts w
set status = 'interrupted', interrupted_at = now(), interruption_reason = 'superseded'
from ranked r
where w.id = r.id and r.rn > 1;

create unique index user_plan_workouts_one_in_progress_idx
  on public.user_plan_workouts (user_id) where status = 'in_progress';

create index activity_samples_user_id_idx on public.activity_samples (user_id);
