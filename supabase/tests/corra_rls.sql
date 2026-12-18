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

create function pg_temp.act_as(p_user uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end
$$;

create function pg_temp.act_as_admin()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'postgres', true);
end
$$;

create temp table corra_ctx (label text primary key, user_id uuid not null);
grant all on corra_ctx to authenticated;

insert into auth.users (id, email, aud, role)
values
  ('00000000-0000-4000-8000-0000000c0a01', 'corra-a@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000c0a02', 'corra-b@test.local', 'authenticated', 'authenticated'),
  ('00000000-0000-4000-8000-0000000c0a03', 'corra-minor@test.local', 'authenticated', 'authenticated');

insert into corra_ctx values
  ('a', '00000000-0000-4000-8000-0000000c0a01'),
  ('b', '00000000-0000-4000-8000-0000000c0a02'),
  ('minor', '00000000-0000-4000-8000-0000000c0a03');

update public.profiles set name = 'Ana Teste', birth_date = '1990-01-01' where id = '00000000-0000-4000-8000-0000000c0a01';
update public.profiles set name = 'Bia Teste', birth_date = '1992-01-01' where id = '00000000-0000-4000-8000-0000000c0a02';
update public.profiles set name = 'Caio Teste', birth_date = (current_date - interval '16 years')::date where id = '00000000-0000-4000-8000-0000000c0a03';

insert into public.ibge_cities (id, name, uf, search_name)
values (3550308, 'São Paulo', 'SP', 'sao paulo'), (3304557, 'Rio de Janeiro', 'RJ', 'rio de janeiro')
on conflict (id) do nothing;

select pg_temp.act_as('00000000-0000-4000-8000-0000000c0a01');
select public.corra_activate(3550308, 'run_5k', 3::smallint, true);
select pg_temp.act_as('00000000-0000-4000-8000-0000000c0a02');
select public.corra_activate(3550308, 'run_5k', 2::smallint, true);

select pg_temp.act_as('00000000-0000-4000-8000-0000000c0a03');
do $$
begin
  perform public.corra_activate(3550308, 'walk_run', 1::smallint, true);
  raise exception 'minor activated';
exception when insufficient_privilege then
  null;
end
$$;

select pg_temp.act_as_admin();
select pg_temp.expect_true(
  not exists (select 1 from public.corra_profiles where user_id = '00000000-0000-4000-8000-0000000c0a03'),
  'menor nao ativa o perfil'
);

insert into public.corra_events (id, creator_id, city_id, title, neighborhood, meeting_point, starts_at, duration_min, phase, capacity)
values ('00000000-0000-4000-8000-0000000c0e01', '00000000-0000-4000-8000-0000000c0a01', 3550308,
        'Treino leve', 'Pinheiros', 'Portão 2 do parque', now() + interval '1 day', 45, 'run_5k', 8);
insert into public.corra_event_participants (event_id, user_id)
values ('00000000-0000-4000-8000-0000000c0e01', '00000000-0000-4000-8000-0000000c0a01');

select pg_temp.act_as('00000000-0000-4000-8000-0000000c0a02');
select pg_temp.expect_true(
  (select meeting_point is null from public.corra_event_detail('00000000-0000-4000-8000-0000000c0e01')),
  'quem nao participa nao le o meeting_point'
);
select pg_temp.expect_true(
  not exists (select 1 from public.corra_events where id = '00000000-0000-4000-8000-0000000c0e01'),
  'tabela base invisivel para nao participante'
);
select pg_temp.expect_true(
  exists (select 1 from public.corra_city_events(3550308) where id = '00000000-0000-4000-8000-0000000c0e01'),
  'evento aparece na view publica'
);
select pg_temp.expect_true(
  exists (select 1 from public.corra_public_profiles(3550308) where user_id = '00000000-0000-4000-8000-0000000c0a01'),
  'perfil ativo aparece na lista de pessoas'
);

insert into public.corra_blocks (blocked_id) values ('00000000-0000-4000-8000-0000000c0a01');
select pg_temp.expect_true(
  not exists (select 1 from public.corra_public_profiles(3550308) where user_id = '00000000-0000-4000-8000-0000000c0a01'),
  'bloqueado some da lista de pessoas'
);
select pg_temp.expect_true(
  not exists (select 1 from public.corra_city_events(3550308) where id = '00000000-0000-4000-8000-0000000c0e01'),
  'evento de bloqueado some da lista'
);

select pg_temp.act_as('00000000-0000-4000-8000-0000000c0a01');
select pg_temp.expect_true(
  not exists (select 1 from public.corra_public_profiles(3550308) where user_id = '00000000-0000-4000-8000-0000000c0a02'),
  'bloqueio vale para os dois lados'
);

do $$
begin
  update public.corra_profiles set status = 'banned' where user_id = auth.uid();
  raise exception 'status escalated';
exception when insufficient_privilege then
  null;
end
$$;

select pg_temp.act_as_admin();
insert into public.corra_invites (sender_id, recipient_id, starts_at, meeting_point, city_id)
values ('00000000-0000-4000-8000-0000000c0a02', '00000000-0000-4000-8000-0000000c0a01', now() + interval '3 days', 'Praça central', 3550308);
select pg_temp.expect_true(
  (select count(*) from public.corra_invites
     where sender_id = '00000000-0000-4000-8000-0000000c0a02'
       and created_at >= date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo')
  >= (select value from public.corra_limits where key = 'invites_per_week' and tier = 'free'),
  'free ja atingiu o limite semanal de convites (a function corra recusa o segundo)'
);

do $$
begin
  insert into public.corra_invites (sender_id, recipient_id, starts_at, meeting_point, city_id)
  values ('00000000-0000-4000-8000-0000000c0a02', '00000000-0000-4000-8000-0000000c0a01', now() + interval '4 days', 'Praça central', 3550308);
  raise exception 'trigger deixou passar o segundo convite';
exception when raise_exception then
  if sqlerrm <> 'limit_reached' then raise; end if;
end
$$;

select pg_temp.act_as('00000000-0000-4000-8000-0000000c0a02');
select pg_temp.expect_true(
  not exists (select 1 from public.corra_public_profiles(3304557)),
  'free nao lista pessoas de outra cidade'
);
select pg_temp.expect_true(
  not exists (select 1 from public.corra_city_events(3304557)),
  'free nao lista eventos de outra cidade'
);

do $$
begin
  update public.corra_profiles set city_id = 3304557 where user_id = auth.uid();
  raise exception 'city_id editavel direto';
exception when insufficient_privilege then
  null;
end
$$;

do $$
begin
  perform public.corra_set_city(3304557);
  raise exception 'troca de cidade sem carencia';
exception when raise_exception then
  if sqlerrm <> 'city_cooldown' then raise; end if;
end
$$;

do $$
begin
  perform public.corra_is_premium('00000000-0000-4000-8000-0000000c0a01');
  raise exception 'corra_is_premium exposta';
exception when insufficient_privilege then
  null;
end
$$;

rollback;
