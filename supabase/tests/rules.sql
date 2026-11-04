begin;

create function pg_temp.expect_true(cond boolean, label text)
returns void
language plpgsql
as $$
begin
  if not coalesce(cond, false) then
    raise exception 'assertion failed: %', label;
  end if;
end
$$;

create function pg_temp.expect_rejected(stmt text, expected_state text, label text)
returns void
language plpgsql
as $$
declare
  v_state text;
begin
  begin
    execute stmt;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate;
    if v_state = expected_state then
      return;
    end if;
    raise exception 'unexpected sqlstate % for %', v_state, label;
  end;
  raise exception 'expected rejection: %', label;
end
$$;

create temp table test_ctx (user_id uuid not null);

insert into test_ctx
select id from public.profiles order by created_at limit 1;

select pg_temp.expect_true(public.route_points_valid(null), 'null route is valid');
select pg_temp.expect_true(public.route_points_valid('[]'::jsonb), 'empty route is valid');
select pg_temp.expect_true(
  public.route_points_valid('[{"latitude":-23.5,"longitude":-46.6}]'::jsonb),
  'point inside ranges is valid'
);
select pg_temp.expect_true(not public.route_points_valid('{}'::jsonb), 'object route is invalid');
select pg_temp.expect_true(not public.route_points_valid('[1]'::jsonb), 'non-object point is invalid');
select pg_temp.expect_true(
  not public.route_points_valid('[{"latitude":"1","longitude":2}]'::jsonb),
  'string latitude is invalid'
);
select pg_temp.expect_true(
  not public.route_points_valid('[{"latitude":91,"longitude":0}]'::jsonb),
  'latitude above 90 is invalid'
);
select pg_temp.expect_true(
  not public.route_points_valid('[{"latitude":0,"longitude":-181}]'::jsonb),
  'longitude below -180 is invalid'
);
select pg_temp.expect_true(
  not public.route_points_valid((
    select jsonb_agg(jsonb_build_object('latitude', 0, 'longitude', 0))
    from generate_series(1, 20001)
  )),
  'more than 20000 points is invalid'
);

do $$
declare
  v_user uuid;
begin
  select user_id into v_user from test_ctx;

  perform pg_temp.expect_rejected(
    format(
      'insert into public.activities (user_id, type, started_at, ended_at, duration_seconds, distance_meters, route)
       values (%L, ''run'', now() - interval ''3 days'', now() - interval ''3 days'' + interval ''1 day'', 86401, 1000, null)',
      v_user
    ),
    '23514',
    'duration above 24 h is rejected'
  );

  perform pg_temp.expect_rejected(
    format(
      'insert into public.activities (user_id, type, started_at, ended_at, duration_seconds, distance_meters, route)
       values (%L, ''run'', now() - interval ''2 days'', now() - interval ''2 days'' + interval ''10 minutes'', 600, 1000, %L::jsonb)',
      v_user,
      '[{"latitude":91,"longitude":0}]'
    ),
    '23514',
    'route with latitude out of range is rejected'
  );
end
$$;

update public.profiles
set onboarding_completed_at = now() + interval '1 day'
where id = (select user_id from test_ctx);

select pg_temp.expect_true(
  (select onboarding_completed_at <= now() from public.profiles where id = (select user_id from test_ctx)),
  'future onboarding date is clamped to server time'
);

do $$
declare
  v_user uuid;
begin
  select user_id into v_user from test_ctx;

  perform set_config('request.jwt.claims', json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  set local role authenticated;

  update public.profiles set avatar_path = v_user::text || '/avatar.jpg' where id = v_user;

  perform pg_temp.expect_rejected(
    format('update public.profiles set avatar_path = %L where id = %L', 'other-user/avatar.jpg', v_user),
    '42501',
    'avatar path in another folder is rejected'
  );

  perform pg_temp.expect_rejected(
    format('update public.profiles set avatar_path = %L where id = %L', v_user::text || '/../avatar.jpg', v_user),
    '42501',
    'avatar path with traversal is rejected'
  );

  reset role;
end
$$;

select 'rules.sql: all assertions passed' as result;

rollback;
