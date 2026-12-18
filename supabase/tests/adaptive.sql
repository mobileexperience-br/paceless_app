begin;

create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if not coalesce(cond, false) then raise exception 'assertion failed: %', label; end if;
  raise notice 'ok: %', label;
end $$;

create function pg_temp.denied(stmt text, label text) returns void language plpgsql as $$
begin
  execute stmt;
  raise exception 'assertion failed (not denied): %', label;
exception when insufficient_privilege or check_violation or raise_exception then
  raise notice 'ok: %', label;
end $$;

create function pg_temp.today() returns date language sql as $$
  select (now() at time zone 'America/Sao_Paulo')::date $$;

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function pg_temp.reset_role() returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
end $$;

create function pg_temp.seed(p uuid, p_weeks int) returns uuid language plpgsql as $$
declare v_plan uuid; v_up uuid; v_week uuid; w int; d int;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (p, p::text || '@test.paceless', '{"name":"Teste QA"}', 'authenticated', 'authenticated');
  insert into public.plans (owner_id, name, goal, level, weeks, sessions_per_week)
  values (p, 'Plano teste', 'complete_5k', 'total_beginner', p_weeks, 3) returning id into v_plan;
  insert into public.user_plans (user_id, plan_id, started_at, current_week_started_on)
  values (p, v_plan, pg_temp.today() - 7, pg_temp.today() - 7) returning id into v_up;
  for w in 1..p_weeks loop
    insert into public.plan_weeks (plan_id, week_number) values (v_plan, w) returning id into v_week;
    foreach d in array array[1, 3, 5] loop
      insert into public.plan_workouts (plan_week_id, day_of_week, title, kind, target_duration_minutes)
      values (v_week, d, 'Corrida', 'run', 18 + w * 2);
    end loop;
  end loop;
  insert into public.user_plan_workouts (user_id, user_plan_id, plan_workout_id, scheduled_date, week_number, attempt)
  select p, v_up, pw2.id, pg_temp.today() - 7 + (pw.week_number - 1) * 7 + pw2.day_of_week - 1, pw.week_number, 1
  from public.plan_weeks pw join public.plan_workouts pw2 on pw2.plan_week_id = pw.id
  where pw.plan_id = v_plan;
  return v_up;
end $$;

create function pg_temp.complete(p_up uuid, n int) returns void language sql as $$
  update public.user_plan_workouts set status = 'completed', completed_at = now()
  where id in (
    select upw.id from public.user_plan_workouts upw join public.user_plans up on up.id = upw.user_plan_id
    where up.id = p_up and upw.week_number = up.current_week and upw.attempt = up.current_attempt
      and upw.status = 'scheduled' order by upw.scheduled_date limit n);
$$;

create function pg_temp.close_week(p_up uuid) returns void language sql as $$
  update public.user_plans set current_week_started_on = pg_temp.today() - 7 where id = p_up;
$$;

select pg_temp.seed('a0000000-0000-4000-8000-00000000000a', 6);
select pg_temp.seed('b0000000-0000-4000-8000-00000000000b', 6);
create temp table ids as select
  (select id from public.user_plans where user_id = 'a0000000-0000-4000-8000-00000000000a') as a_up,
  (select id from public.user_plans where user_id = 'b0000000-0000-4000-8000-00000000000b') as b_up,
  (select id from public.user_plan_workouts where user_id = 'b0000000-0000-4000-8000-00000000000b' limit 1) as b_w;
grant select on ids to authenticated;

select pg_temp.as_user('a0000000-0000-4000-8000-00000000000a');
insert into public.session_feedback (user_plan_workout_id, rpe, pain_level)
select id, 4, 0 from public.user_plan_workouts where week_number = 1 limit 1;
select pg_temp.ok((select count(*) = 1 from public.session_feedback), 'owner inserts and reads own feedback');
select pg_temp.denied(format('insert into public.session_feedback (user_plan_workout_id, rpe) values (%L, 5)', (select b_w from ids)), 'cannot attach feedback to other user session');
select pg_temp.denied(format('insert into public.session_feedback (user_id, user_plan_workout_id) values (%L, %L)', 'b0000000-0000-4000-8000-00000000000b', (select b_w from ids)), 'cannot spoof user_id');
select pg_temp.denied('update public.session_feedback set rpe = 9', 'feedback is immutable for client');
select pg_temp.denied(format('insert into public.plan_adjustments (user_id, user_plan_id, week_number, attempt, decision, source) values (auth.uid(), %L, 1, 1, ''advance'', ''rule'')', (select a_up from ids)), 'client cannot write plan_adjustments');
select pg_temp.denied(format('select public.apply_plan_adjustment(auth.uid(), %L, ''{"decision":"advance"}'', null, null)', pg_temp.today()), 'client cannot call apply_plan_adjustment');
select pg_temp.denied(format('select public.adapt_week_snapshot(auth.uid(), %L)', pg_temp.today()), 'client cannot read snapshot');
select pg_temp.denied(format('select public._step_back_plan_week_for(auth.uid(), %L, 1)', pg_temp.today()), 'client cannot call internal moves');
select pg_temp.denied('update public.user_plans set paused_at = null', 'client cannot change paused_at');
select pg_temp.ok((select count(*) = 0 from public.user_plan_workouts where user_id = 'b0000000-0000-4000-8000-00000000000b'), 'rls hides other user sessions');
select pg_temp.reset_role();

select pg_temp.complete((select a_up from ids), 2);
set local role service_role;
select pg_temp.ok((select count(*) = 2 from public.adapt_due_users(pg_temp.today())), 'both closed weeks are due');
select pg_temp.ok((select jsonb_array_length(public.adapt_week_snapshot('a0000000-0000-4000-8000-00000000000a', pg_temp.today()) -> 'sessions') = 3), 'snapshot lists 3 run sessions');
select pg_temp.ok((select public.adapt_week_snapshot('a0000000-0000-4000-8000-00000000000a', pg_temp.today()) ->> 'sessions_observed_total' = '2'), 'snapshot counts observed sessions');
select pg_temp.ok((select public.apply_plan_adjustment('a0000000-0000-4000-8000-00000000000a', pg_temp.today(), '{"decision":"advance","steps":1,"ruleId":"advance","ruleVersion":"v1.0"}', 'Avançar', '{}') ->> 'applied_decision' = 'advance'), 'rule advance applied');
reset role;
select pg_temp.ok((select current_week = 2 and current_attempt = 1 from public.user_plans where id = (select a_up from ids)), 'advance moves to week 2');
set local role service_role;
select pg_temp.ok((select public.apply_plan_adjustment('a0000000-0000-4000-8000-00000000000a', pg_temp.today(), '{"decision":"advance"}', null, null) ->> 'status' = 'not_closed'), 'second run is a no-op');
select pg_temp.ok((select public.apply_plan_adjustment('b0000000-0000-4000-8000-00000000000b', pg_temp.today(), '{"decision":"advance","steps":1}', null, null) ->> 'applied_decision' = 'repeat'), 'advance below minimum degrades to repeat');
reset role;
select pg_temp.ok((select current_week = 1 and current_attempt = 2 from public.user_plans where id = (select b_up from ids)), 'repeat creates attempt 2');

update public.user_plans set current_week = 3, current_attempt = 1 where id = (select a_up from ids);
select pg_temp.close_week((select a_up from ids));
set local role service_role;
select pg_temp.ok((select public.apply_plan_adjustment('a0000000-0000-4000-8000-00000000000a', pg_temp.today(), '{"decision":"regress","steps":2,"ruleId":"regress_gap_14"}', null, null) ->> 'applied_decision' = 'regress'), 'regress 2 applied');
reset role;
select pg_temp.ok((select current_week = 1 and current_attempt = 2 from public.user_plans where id = (select a_up from ids)), 'regress lands on week 1 new attempt');
select pg_temp.ok((select count(*) = 3 from public.user_plan_workouts where user_plan_id = (select a_up from ids) and week_number = 2 and attempt = 2 and status = 'scheduled'), 'intermediate week gets fresh attempt');
select pg_temp.complete((select a_up from ids), 3);
select pg_temp.close_week((select a_up from ids));
set local role service_role;
select public.apply_plan_adjustment('a0000000-0000-4000-8000-00000000000a', pg_temp.today(), '{"decision":"advance","steps":1}', null, null);
select pg_temp.ok((select (public.adapt_week_snapshot('a0000000-0000-4000-8000-00000000000a', pg_temp.today()) -> 'state' ->> 'completed') = '0'), 'week revisited after regress starts empty');
reset role;
select pg_temp.ok((select current_week = 2 and current_attempt = 2 from public.user_plans where id = (select a_up from ids)), 'advance picks fresh attempt');

select pg_temp.close_week((select a_up from ids));
set local role service_role;
select public.apply_plan_adjustment('a0000000-0000-4000-8000-00000000000a', pg_temp.today(), '{"decision":"pause","steps":1,"ruleId":"pause_pain_stop"}', 'Dor', null);
select pg_temp.ok((select count(*) = 0 from public.adapt_due_users(pg_temp.today()) u where u = 'a0000000-0000-4000-8000-00000000000a'), 'paused user is not due');
reset role;
select pg_temp.ok((select paused_at is not null and current_week = 1 from public.user_plans where id = (select a_up from ids)), 'pause steps back and pauses');
select pg_temp.as_user('a0000000-0000-4000-8000-00000000000a');
select pg_temp.denied(format('select public.advance_plan_week(%L)', pg_temp.today()), 'manual advance blocked while paused');
select pg_temp.ok((select count(*) = 4 from public.plan_adjustments), 'owner sees own adjustments only');
select public.resume_plan(pg_temp.today());
select pg_temp.ok((select paused_at is null from public.user_plans), 'resume clears pause');
select pg_temp.denied(format('select public.resume_plan(%L)', pg_temp.today()), 'resume twice is rejected');
select pg_temp.reset_role();

select pg_temp.close_week((select b_up from ids));
select pg_temp.as_user('b0000000-0000-4000-8000-00000000000b');
select public.repeat_plan_week(pg_temp.today());
select pg_temp.ok((select count(*) = 2 and bool_or(source = 'manual') from public.plan_adjustments), 'manual repeat is logged');
select pg_temp.reset_role();

insert into public.plan_adjustments (user_id, user_plan_id, week_number, attempt, decision, source)
select user_id, id, current_week, current_attempt, 'hold', 'rule' from public.user_plans where id = (select b_up from ids);
select pg_temp.close_week((select b_up from ids));
set local role service_role;
select pg_temp.ok((select public.apply_plan_adjustment('b0000000-0000-4000-8000-00000000000b', pg_temp.today(), '{"decision":"hold"}', null, null) ->> 'status' = 'duplicate'), 'same week and attempt is applied once');
reset role;

rollback;
