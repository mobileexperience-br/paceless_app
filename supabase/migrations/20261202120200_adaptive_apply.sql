create function public._log_manual_adjustment(p_user uuid, p_state jsonb, p_decision text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.plan_adjustments (
    user_id, user_plan_id, week_number, attempt, decision, applied_decision, steps, source
  )
  values (
    p_user, (p_state ->> 'user_plan_id')::uuid, (p_state ->> 'current_week')::smallint,
    (p_state ->> 'current_attempt')::smallint, p_decision, p_decision,
    case when p_decision = 'advance' then 1 else 0 end, 'manual'
  )
  on conflict (user_plan_id, week_number, attempt, source) do nothing;
$$;

create or replace function public.advance_plan_week(p_today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_state jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  v_state := public.plan_week_state(v_user, p_today);
  if v_state is null then
    raise exception 'plan_not_found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.user_plans where user_id = v_user and status = 'active' and paused_at is not null) then
    raise exception 'cannot_advance:paused' using errcode = 'P0001';
  end if;
  if not (v_state ->> 'can_advance')::boolean then
    raise exception 'cannot_advance:%', v_state ->> 'block_reason' using errcode = 'P0001';
  end if;

  perform public._log_manual_adjustment(v_user, v_state, 'advance');
  perform public._advance_plan_week_for(v_user, p_today);
  return public.plan_week_state(v_user, p_today);
end;
$$;

create or replace function public.repeat_plan_week(p_today date)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_state jsonb;
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if p_today is null or not isfinite(p_today)
    or abs(p_today - (now() at time zone 'America/Sao_Paulo')::date) > 1 then
    raise exception 'invalid_today' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 0));

  v_state := public.plan_week_state(v_user, p_today);
  if v_state is null then
    raise exception 'plan_not_found' using errcode = 'P0002';
  end if;
  if not (v_state ->> 'can_repeat')::boolean then
    raise exception 'cannot_repeat:not_closed' using errcode = 'P0001';
  end if;

  perform public._log_manual_adjustment(v_user, v_state, 'repeat');
  perform public._repeat_plan_week_for(v_user, p_today);
  return public.plan_week_state(v_user, p_today);
end;
$$;

create function public.apply_plan_adjustment(
  p_user uuid,
  p_today date,
  p_verdict jsonb,
  p_reason text,
  p_inputs jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state jsonb;
  v_decision text := p_verdict ->> 'decision';
  v_steps int := coalesce((p_verdict ->> 'steps')::int, 0);
  v_applied text;
  v_id uuid;
begin
  if p_user is null or p_today is null or not isfinite(p_today) then
    raise exception 'invalid_input' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  v_state := public.plan_week_state(p_user, p_today);
  if v_state is null then
    return jsonb_build_object('status', 'no_plan');
  end if;
  if exists (select 1 from public.user_plans where user_id = p_user and status = 'active' and paused_at is not null) then
    return jsonb_build_object('status', 'paused');
  end if;
  if not (v_state ->> 'closed')::boolean then
    return jsonb_build_object('status', 'not_closed');
  end if;

  v_applied := case
    when v_decision = 'advance' and (v_state ->> 'can_advance')::boolean then 'advance'
    when v_decision = 'advance' then 'repeat'
    else v_decision
  end;

  insert into public.plan_adjustments (
    user_id, user_plan_id, week_number, attempt, decision, applied_decision, steps, source,
    rule_version, rule_fired, reason, capped, cap_seconds, inputs
  )
  values (
    p_user, (v_state ->> 'user_plan_id')::uuid, (v_state ->> 'current_week')::smallint,
    (v_state ->> 'current_attempt')::smallint, v_decision, v_applied, v_steps, 'rule',
    p_verdict ->> 'ruleVersion', p_verdict ->> 'ruleId', left(p_reason, 400),
    coalesce((p_verdict ->> 'capped')::boolean, false), (p_verdict ->> 'capSeconds')::int,
    coalesce(p_inputs, '{}'::jsonb)
  )
  on conflict (user_plan_id, week_number, attempt, source) do nothing
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object('status', 'duplicate');
  end if;

  if v_applied = 'advance' then
    perform public._advance_plan_week_for(p_user, p_today);
  elsif v_applied in ('hold', 'repeat') then
    perform public._repeat_plan_week_for(p_user, p_today);
  elsif v_applied = 'regress' then
    perform public._step_back_plan_week_for(p_user, p_today, v_steps);
  elsif v_applied = 'pause' then
    perform public._step_back_plan_week_for(p_user, p_today, greatest(v_steps, 1));
    update public.user_plans set paused_at = now()
    where user_id = p_user and status = 'active';
  else
    raise exception 'invalid_decision' using errcode = 'P0001';
  end if;

  return jsonb_build_object('status', 'applied', 'id', v_id, 'applied_decision', v_applied);
end;
$$;

revoke execute on function public._log_manual_adjustment(uuid, jsonb, text) from public, anon, authenticated;
revoke execute on function public.apply_plan_adjustment(uuid, date, jsonb, text, jsonb) from public, anon, authenticated;
grant execute on function public.apply_plan_adjustment(uuid, date, jsonb, text, jsonb) to service_role;
