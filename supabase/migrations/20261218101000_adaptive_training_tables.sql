create table public.session_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  user_plan_workout_id uuid not null references public.user_plan_workouts (id) on delete cascade,
  activity_id uuid references public.activities (id) on delete set null,
  rpe smallint check (rpe between 1 and 10),
  pain_level smallint not null default 0 check (pain_level between 0 and 10),
  pain_location text check (char_length(pain_location) between 1 and 60),
  pain_altered_gait boolean not null default false,
  pain_stopped boolean not null default false,
  pain_next_day boolean not null default false,
  completed_fraction numeric(4, 3) check (completed_fraction between 0 and 1),
  skip_reason text check (skip_reason in ('time', 'fatigue', 'pain', 'weather', 'motivation', 'other')),
  created_at timestamptz not null default now()
);

create index session_feedback_user_idx on public.session_feedback (user_id, created_at desc);
create index session_feedback_workout_idx on public.session_feedback (user_plan_workout_id);

alter table public.session_feedback enable row level security;

create policy "session_feedback_select_own"
  on public.session_feedback for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy "session_feedback_insert_own"
  on public.session_feedback for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.user_plan_workouts upw
      where upw.id = user_plan_workout_id and upw.user_id = (select auth.uid())
    )
    and (
      activity_id is null
      or exists (
        select 1 from public.activities a
        where a.id = activity_id and a.user_id = (select auth.uid())
      )
    )
  );

revoke all on public.session_feedback from anon, authenticated;
grant select on public.session_feedback to authenticated;
grant insert (
  user_plan_workout_id, activity_id, rpe, pain_level, pain_location,
  pain_altered_gait, pain_stopped, pain_next_day, completed_fraction, skip_reason
) on public.session_feedback to authenticated;

create table public.plan_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  user_plan_id uuid not null references public.user_plans (id) on delete cascade,
  week_number smallint not null check (week_number >= 1),
  attempt smallint not null check (attempt >= 1),
  decision text not null check (decision in ('advance', 'hold', 'repeat', 'regress', 'pause')),
  applied_decision text check (applied_decision in ('advance', 'hold', 'repeat', 'regress', 'pause')),
  steps smallint not null default 0 check (steps between 0 and 52),
  source text not null check (source in ('rule', 'manual', 'llm')),
  rule_version text check (char_length(rule_version) <= 20),
  rule_fired text check (char_length(rule_fired) <= 40),
  reason text check (char_length(reason) <= 400),
  capped boolean not null default false,
  cap_seconds int check (cap_seconds > 0),
  inputs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_plan_id, week_number, attempt, source)
);

create index plan_adjustments_user_idx on public.plan_adjustments (user_id, created_at desc);

alter table public.plan_adjustments enable row level security;

create policy "plan_adjustments_select_own"
  on public.plan_adjustments for select
  to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.plan_adjustments from anon, authenticated;
grant select on public.plan_adjustments to authenticated;

alter table public.user_plans add column paused_at timestamptz;
