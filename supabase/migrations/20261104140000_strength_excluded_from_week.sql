-- Musculação (kind = 'strength') não entra nos contadores semanais do plano.
-- Decisão provisória DP-86: a regra vale até decisão do Pedro sobre registro de musculação.

create or replace function public.plan_week_state(p_user uuid, p_today date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_plan uuid;
  v_week smallint;
  v_attempt smallint;
  v_started date;
  v_available smallint;
  v_full smallint;
  v_tier text;
  v_eligible int;
  v_completed int;
  v_open int;
  v_closed boolean;
  v_minimum int;
  v_locked boolean;
  v_reason text;
begin
  select up.id, up.current_week, up.current_attempt, up.current_week_started_on,
         pl.weeks, coalesce(pl.full_weeks, pl.weeks), coalesce(pl.tier, 'full')
  into v_user_plan, v_week, v_attempt, v_started, v_available, v_full, v_tier
  from public.user_plans up
  join public.plans pl on pl.id = up.plan_id
  where up.user_id = p_user and up.status = 'active';

  if not found then
    return null;
  end if;

  select
    count(*) filter (where upw.status <> 'cancelled'),
    count(*) filter (where upw.status = 'completed'),
    count(*) filter (where upw.status in ('scheduled', 'in_progress', 'paused'))
  into v_eligible, v_completed, v_open
  from public.user_plan_workouts upw
  join public.plan_workouts pw on pw.id = upw.plan_workout_id
  where upw.user_plan_id = v_user_plan and upw.week_number = v_week and upw.attempt = v_attempt
    and pw.kind = 'run';

  v_closed := coalesce(p_today > v_started + 6 or (v_eligible > 0 and v_open = 0), false);
  v_minimum := ceil(v_eligible * 2 / 3.0)::int;
  v_locked := v_week >= v_available and v_available < v_full;

  v_reason := case
    when not v_closed then 'not_closed'
    when v_completed < v_minimum then 'below_minimum'
    when v_locked then 'locked'
    else null
  end;

  return jsonb_build_object(
    'user_plan_id', v_user_plan,
    'current_week', v_week,
    'current_attempt', v_attempt,
    'week_started_on', v_started,
    'week_ends_on', v_started + 6,
    'available_weeks', v_available,
    'full_weeks', v_full,
    'eligible', v_eligible,
    'completed', v_completed,
    'minimum', v_minimum,
    'adherence', case when v_eligible = 0 then null else round(v_completed::numeric / v_eligible, 4) end,
    'closed', coalesce(v_closed, false),
    'can_advance', v_reason is null,
    'can_repeat', coalesce(v_closed, false),
    'is_last_week', v_week >= v_full,
    'block_reason', v_reason
  );
end;
$$;
