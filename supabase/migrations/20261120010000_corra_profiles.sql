create table public.corra_profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  city_id integer not null references public.ibge_cities (id),
  phase text not null check (phase in ('walk_run', 'run_5k', 'run_10k', 'maintain')),
  plan_week smallint check (plan_week between 1 and 52),
  show_photo boolean not null default true,
  status text not null default 'active' check (status in ('active', 'paused', 'suspended', 'banned')),
  consent_at timestamptz not null,
  conduct_accepted_at timestamptz not null,
  verified_phone boolean not null default false,
  phone_hash text,
  birth_date date,
  city_changed_at timestamptz not null default now(),
  people_searches smallint not null default 0,
  people_window_start timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index corra_profiles_city_status_idx on public.corra_profiles (city_id, status);

create trigger corra_profiles_set_updated_at
  before update on public.corra_profiles
  for each row execute function public.set_updated_at();

alter table public.corra_profiles enable row level security;

create policy "corra_profiles_select_own"
  on public.corra_profiles for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "corra_profiles_update_own"
  on public.corra_profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "corra_profiles_delete_own"
  on public.corra_profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.corra_profiles from public, anon, authenticated;
grant select, delete on public.corra_profiles to authenticated;
grant update (phase, plan_week, show_photo, status) on public.corra_profiles to authenticated;

create function public.corra_guard_profile_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if old.status in ('suspended', 'banned') and new.status <> old.status then
      raise exception 'status_locked' using errcode = '42501';
    end if;
    if new.status not in ('active', 'paused') and new.status <> old.status then
      raise exception 'status_not_allowed' using errcode = '42501';
    end if;
  end if;
  return new;
end
$$;

create trigger corra_profiles_guard_status
  before update on public.corra_profiles
  for each row execute function public.corra_guard_profile_status();

create function public.corra_is_adult(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select coalesce(c.birth_date, p.birth_date) <= (current_date - interval '18 years')::date
    from public.profiles p
    left join public.corra_profiles c on c.user_id = p.id
    where p.id = p_user
  ), false);
$$;

create function public.corra_is_active(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.corra_profiles c
    where c.user_id = p_user and c.status = 'active'
  );
$$;

create function public.corra_activate(p_city integer, p_phase text, p_plan_week smallint, p_show_photo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not public.corra_is_adult(v_user) then
    raise exception 'not_adult' using errcode = '42501';
  end if;
  insert into public.corra_profiles (user_id, city_id, phase, plan_week, show_photo, consent_at, conduct_accepted_at, birth_date)
  select v_user, p_city, p_phase, p_plan_week, coalesce(p_show_photo, true), now(), now(), p.birth_date
  from public.profiles p where p.id = v_user
  on conflict (user_id) do update
    set city_id = case when public.corra_profiles.city_changed_at < now() - interval '30 days'
                       then excluded.city_id else public.corra_profiles.city_id end,
        city_changed_at = case when public.corra_profiles.city_changed_at < now() - interval '30 days'
                                and excluded.city_id <> public.corra_profiles.city_id
                               then now() else public.corra_profiles.city_changed_at end,
        phase = excluded.phase,
        plan_week = excluded.plan_week,
        show_photo = excluded.show_photo,
        consent_at = excluded.consent_at,
        conduct_accepted_at = excluded.conduct_accepted_at,
        status = case when public.corra_profiles.status in ('suspended', 'banned')
                      then public.corra_profiles.status else 'active' end;
end
$$;

create function public.corra_self_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.corra_is_active(auth.uid());
$$;

revoke all on function public.corra_is_adult(uuid) from public, anon, authenticated;
revoke all on function public.corra_is_active(uuid) from public, anon, authenticated;
revoke all on function public.corra_self_active() from public, anon;
revoke all on function public.corra_activate(integer, text, smallint, boolean) from public, anon;
grant execute on function public.corra_is_adult(uuid) to service_role;
grant execute on function public.corra_is_active(uuid) to service_role;
grant execute on function public.corra_self_active() to authenticated;
grant execute on function public.corra_activate(integer, text, smallint, boolean) to authenticated;

create table public.corra_blocks (
  blocker_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index corra_blocks_blocked_id_idx on public.corra_blocks (blocked_id);

alter table public.corra_blocks enable row level security;

create policy "corra_blocks_select_own"
  on public.corra_blocks for select to authenticated
  using ((select auth.uid()) = blocker_id);

create policy "corra_blocks_insert_own"
  on public.corra_blocks for insert to authenticated
  with check ((select auth.uid()) = blocker_id);

create policy "corra_blocks_delete_own"
  on public.corra_blocks for delete to authenticated
  using ((select auth.uid()) = blocker_id);

revoke all on public.corra_blocks from public, anon, authenticated;
grant select, delete on public.corra_blocks to authenticated;
grant insert (blocked_id) on public.corra_blocks to authenticated;

create function public.corra_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.corra_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

revoke all on function public.corra_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.corra_blocked_between(uuid, uuid) to authenticated;
