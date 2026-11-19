create function public.corra_is_premium(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and s.entitlement = 'premium'
      and s.is_active
      and (s.expires_at is null or s.expires_at > now())
  );
$$;

create function public.corra_feature_allowed(p_key text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return coalesce((
    select l.value is null or l.value > 0
    from public.corra_limits l
    where l.key = p_key
      and l.tier = case when public.corra_is_premium(auth.uid()) then 'premium' else 'free' end
  ), false);
end
$$;

revoke all on function public.corra_is_premium(uuid) from public, anon, authenticated;
revoke all on function public.corra_feature_allowed(text) from public, anon;
grant execute on function public.corra_is_premium(uuid) to service_role;
grant execute on function public.corra_feature_allowed(text) to authenticated;

create table public.corra_trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  city_id integer not null references public.ibge_cities (id),
  starts_on date not null,
  ends_on date not null,
  check (ends_on >= starts_on and ends_on - starts_on <= 30)
);

create index corra_trips_city_dates_idx on public.corra_trips (city_id, starts_on, ends_on);
create index corra_trips_user_idx on public.corra_trips (user_id);

alter table public.corra_trips enable row level security;

create policy "corra_trips_select_own"
  on public.corra_trips for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "corra_trips_insert_own_premium"
  on public.corra_trips for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and public.corra_feature_allowed('travel_mode')
    and public.corra_self_active()
    and ends_on >= current_date
  );

create policy "corra_trips_update_own"
  on public.corra_trips for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and public.corra_feature_allowed('travel_mode')
    and public.corra_self_active()
    and ends_on >= current_date
  );

create policy "corra_trips_delete_own"
  on public.corra_trips for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.corra_trips from public, anon, authenticated;
grant select, delete on public.corra_trips to authenticated;
grant insert (city_id, starts_on, ends_on), update (city_id, starts_on, ends_on) on public.corra_trips to authenticated;

create table public.corra_ratings (
  id uuid primary key default gen_random_uuid(),
  rater_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  event_id uuid references public.corra_events (id) on delete cascade,
  invite_id uuid references public.corra_invites (id) on delete cascade,
  score smallint not null check (score between 1 and 5),
  felt_safe boolean not null,
  created_at timestamptz not null default now(),
  check ((event_id is null) <> (invite_id is null)),
  unique (rater_id, event_id),
  unique (rater_id, invite_id)
);

create index corra_ratings_event_idx on public.corra_ratings (event_id);
create index corra_ratings_invite_idx on public.corra_ratings (invite_id);

alter table public.corra_ratings enable row level security;

create policy "corra_ratings_select_own"
  on public.corra_ratings for select to authenticated
  using ((select auth.uid()) = rater_id);

create policy "corra_ratings_insert_own"
  on public.corra_ratings for insert to authenticated
  with check (
    (select auth.uid()) = rater_id
    and (
      (event_id is not null and exists (
        select 1 from public.corra_event_participants ep
        join public.corra_events e on e.id = ep.event_id
        where ep.event_id = corra_ratings.event_id
          and ep.user_id = (select auth.uid())
          and e.starts_at < now()
      ))
      or (invite_id is not null and exists (
        select 1 from public.corra_invites i
        where i.id = corra_ratings.invite_id
          and i.status in ('accepted', 'done')
          and (select auth.uid()) in (i.sender_id, i.recipient_id)
          and i.starts_at < now()
      ))
    )
  );

revoke all on public.corra_ratings from public, anon, authenticated;
grant select on public.corra_ratings to authenticated;
grant insert (event_id, invite_id, score, felt_safe) on public.corra_ratings to authenticated;

create table public.corra_city_watch (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  city_id integer not null references public.ibge_cities (id),
  created_at timestamptz not null default now(),
  primary key (user_id, city_id)
);

create index corra_city_watch_city_idx on public.corra_city_watch (city_id);

alter table public.corra_city_watch enable row level security;

create policy "corra_city_watch_select_own"
  on public.corra_city_watch for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "corra_city_watch_insert_own"
  on public.corra_city_watch for insert to authenticated
  with check ((select auth.uid()) = user_id and public.corra_self_active());

create policy "corra_city_watch_delete_own"
  on public.corra_city_watch for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.corra_city_watch from public, anon, authenticated;
grant select, delete on public.corra_city_watch to authenticated;
grant insert (city_id) on public.corra_city_watch to authenticated;

create table public.corra_limits (
  key text not null,
  tier text not null check (tier in ('free', 'premium')),
  value integer,
  primary key (key, tier)
);

insert into public.corra_limits (key, tier, value) values
  ('invites_per_week', 'free', 1),
  ('invites_per_week', 'premium', null),
  ('future_events_created', 'free', 2),
  ('future_events_created', 'premium', 2),
  ('events_created_per_week', 'free', 3),
  ('events_created_per_week', 'premium', 3),
  ('future_events_joined', 'free', 5),
  ('future_events_joined', 'premium', 5),
  ('messages_per_10_min', 'free', 20),
  ('messages_per_10_min', 'premium', 20),
  ('people_searches_per_hour', 'free', 30),
  ('people_searches_per_hour', 'premium', 30),
  ('travel_mode', 'free', 0),
  ('travel_mode', 'premium', 1),
  ('advanced_filters', 'free', 0),
  ('advanced_filters', 'premium', 1);

alter table public.corra_limits enable row level security;

create policy "corra_limits_select_authenticated"
  on public.corra_limits for select to authenticated
  using (true);

revoke all on public.corra_limits from public, anon, authenticated;
grant select on public.corra_limits to authenticated;
