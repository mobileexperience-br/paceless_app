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

create function pg_temp.partition_count(p_day date)
returns int
language sql
as $$
  select count(*)::int
    from pg_inherits i
    join pg_class c on c.oid = i.inhrelid
   where i.inhparent = 'public.app_traces'::regclass
     and c.relname = 'app_traces_p' || to_char(p_day, 'YYYYMMDD');
$$;

create temp table test_today as select (now() at time zone 'utc')::date as day;
grant select on test_today to authenticated, anon;

select pg_temp.expect_true(
  (select c.relkind = 'p' from pg_class c where c.oid = 'public.app_traces'::regclass),
  'app_traces is partitioned'
);

select pg_temp.expect_true(
  (select enabled and default_level = 'full' and sample_rate = 1.0 from public.trace_config),
  'trace_config defaults to enabled, full, sample_rate 1.0'
);

select pg_temp.expect_true(
  (select bool_and(pg_temp.partition_count(d::date) = 1)
     from test_today, generate_series(day, day + 3, interval '1 day') d),
  'partitions exist from today to today + 3'
);

select pg_temp.expect_true(
  (select bool_and(c.relrowsecurity)
     from pg_inherits i join pg_class c on c.oid = i.inhrelid
    where i.inhparent = 'public.app_traces'::regclass),
  'every partition has row level security'
);

select pg_temp.expect_true(
  (select bool_and(not has_table_privilege('authenticated', c.oid, 'select')
               and not has_table_privilege('anon', c.oid, 'insert'))
     from pg_inherits i join pg_class c on c.oid = i.inhrelid
    where i.inhparent = 'public.app_traces'::regclass),
  'partitions have no grants for anon or authenticated'
);

insert into public.app_traces (occurred_at, session_id, install_id, platform, app_version, kind, name, mode)
values (now(), gen_random_uuid(), gen_random_uuid(), 'android', '1.0.0', 'nav', 'nav.screen', 'full');

select pg_temp.expect_true(
  (select t.tableoid::regclass::text = 'app_traces_p' || to_char(day, 'YYYYMMDD')
     from public.app_traces t, test_today order by t.id desc limit 1),
  'new row lands in today partition'
);

do $$
declare
  v_old date := (select day - 8 from test_today);
  v_edge date := (select day - 7 from test_today);
  v_kept date := (select day - 6 from test_today);
  v_day date;
begin
  foreach v_day in array array[v_old, v_edge, v_kept] loop
    execute format(
      'create table public.%I partition of public.app_traces for values from (%L) to (%L)',
      'app_traces_p' || to_char(v_day, 'YYYYMMDD'),
      v_day::text || ' 00:00:00+00',
      (v_day + 1)::text || ' 00:00:00+00'
    );
  end loop;
  insert into public.app_traces (created_at, occurred_at, session_id, install_id, platform, app_version, kind, name)
  values (v_old::timestamptz + interval '1 hour', now(), gen_random_uuid(), gen_random_uuid(), 'ios', '1.0.0', 'log', 'old');
end
$$;

select public.maintain_app_traces_partitions();

select pg_temp.expect_true(
  (select pg_temp.partition_count(day - 8) = 0 and pg_temp.partition_count(day - 7) = 0 from test_today),
  'partitions 7 days old or older are dropped'
);

select pg_temp.expect_true(
  (select pg_temp.partition_count(day - 6) = 1 from test_today),
  'partition 6 days old is kept'
);

select pg_temp.expect_true(
  not exists (select 1 from public.app_traces where name = 'old'),
  'rows older than 7 days are gone'
);

select pg_temp.expect_true(
  exists (select 1 from cron.job where jobname = 'app-traces-partitions')
  and not exists (select 1 from cron.job where jobname = 'app-traces-retention'),
  'daily partition job is scheduled and the old retention job is gone'
);

do $$
begin
  set local role authenticated;
  perform pg_temp.expect_rejected('select * from public.app_traces', '42501', 'authenticated cannot read app_traces');
  perform pg_temp.expect_rejected(
    format('select * from public.%I', 'app_traces_p' || to_char((select day from test_today), 'YYYYMMDD')),
    '42501',
    'authenticated cannot read a partition'
  );
  perform pg_temp.expect_rejected('select * from public.trace_config', '42501', 'authenticated cannot read trace_config');
  perform pg_temp.expect_rejected(
    'select public.maintain_app_traces_partitions()',
    '42501',
    'authenticated cannot run partition maintenance'
  );
  reset role;
  set local role anon;
  perform pg_temp.expect_rejected(
    'insert into public.app_traces (occurred_at, session_id, install_id, platform, app_version, kind, name) values (now(), gen_random_uuid(), gen_random_uuid(), ''web'', ''1'', ''log'', ''x'')',
    '42501',
    'anon cannot insert app_traces'
  );
  reset role;
end
$$;

select 'app_traces.sql: all assertions passed' as result;

rollback;
