create table public.corra_events (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users (id) on delete cascade,
  city_id integer not null references public.ibge_cities (id),
  title text not null check (char_length(title) between 3 and 60),
  neighborhood text not null check (char_length(neighborhood) between 2 and 60),
  meeting_point text not null check (char_length(meeting_point) between 3 and 140),
  starts_at timestamptz not null,
  duration_min smallint not null check (duration_min between 15 and 180),
  phase text not null check (phase in ('walk_run', 'run_5k', 'run_10k', 'maintain')),
  reference_workout jsonb check (reference_workout is null or jsonb_typeof(reference_workout) = 'object'),
  accessible_route boolean not null default false,
  capacity smallint not null check (capacity between 3 and 20),
  audience text not null default 'all' check (audience in ('all')),
  is_official boolean not null default false,
  is_featured boolean not null default false,
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled', 'done', 'removed')),
  reminder_sent_at timestamptz,
  checkin_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index corra_events_city_starts_idx on public.corra_events (city_id, starts_at) where status = 'scheduled';
create index corra_events_creator_idx on public.corra_events (creator_id, starts_at);

create trigger corra_events_set_updated_at
  before update on public.corra_events
  for each row execute function public.set_updated_at();

create table public.corra_event_participants (
  event_id uuid not null references public.corra_events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  muted boolean not null default false,
  attended boolean,
  activity_id uuid references public.activities (id) on delete set null,
  primary key (event_id, user_id)
);

create index corra_event_participants_user_idx on public.corra_event_participants (user_id);
create index corra_event_participants_activity_idx on public.corra_event_participants (activity_id);

create function public.corra_is_participant(p_event uuid, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.corra_event_participants ep
    where ep.event_id = p_event and ep.user_id = p_user
  );
$$;

revoke all on function public.corra_is_participant(uuid, uuid) from public, anon;
grant execute on function public.corra_is_participant(uuid, uuid) to authenticated;

alter table public.corra_events enable row level security;
alter table public.corra_event_participants enable row level security;

create policy "corra_events_select_member"
  on public.corra_events for select to authenticated
  using (
    (select auth.uid()) = creator_id
    or public.corra_is_participant(id, (select auth.uid()))
  );

create policy "corra_events_update_creator"
  on public.corra_events for update to authenticated
  using ((select auth.uid()) = creator_id)
  with check ((select auth.uid()) = creator_id and status = 'cancelled');

revoke all on public.corra_events from public, anon, authenticated;
grant select on public.corra_events to authenticated;
grant update (status) on public.corra_events to authenticated;

create policy "corra_event_participants_select_same_event"
  on public.corra_event_participants for select to authenticated
  using (public.corra_is_participant(event_id, (select auth.uid())));

create policy "corra_event_participants_update_own"
  on public.corra_event_participants for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "corra_event_participants_delete_own"
  on public.corra_event_participants for delete to authenticated
  using ((select auth.uid()) = user_id);

revoke all on public.corra_event_participants from public, anon, authenticated;
grant select, delete on public.corra_event_participants to authenticated;
grant update (muted, attended, activity_id) on public.corra_event_participants to authenticated;

create function public.corra_guard_checkin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_starts timestamptz;
begin
  if new.attended is not distinct from old.attended and new.activity_id is not distinct from old.activity_id then
    return new;
  end if;
  select e.starts_at into v_starts from public.corra_events e where e.id = new.event_id;
  if v_starts is null or now() < v_starts then
    raise exception 'checkin_window' using errcode = '22023';
  end if;
  if now() > v_starts + interval '7 days' then
    raise exception 'checkin_window' using errcode = '22023';
  end if;
  if new.activity_id is not null and not exists (
    select 1 from public.activities a
    where a.id = new.activity_id
      and a.user_id = new.user_id
      and a.started_at between v_starts - interval '3 hours' and v_starts + interval '3 hours'
  ) then
    raise exception 'activity_not_eligible' using errcode = '22023';
  end if;
  return new;
end
$$;

create trigger corra_event_participants_guard_checkin
  before update on public.corra_event_participants
  for each row execute function public.corra_guard_checkin();

create function public.corra_guard_creator_leave()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user = 'authenticated' and exists (
    select 1 from public.corra_events e
    where e.id = old.event_id and e.creator_id = old.user_id and e.status = 'scheduled'
  ) then
    raise exception 'creator_cannot_leave' using errcode = '42501';
  end if;
  return old;
end
$$;

create trigger corra_event_participants_guard_leave
  before delete on public.corra_event_participants
  for each row execute function public.corra_guard_creator_leave();

create view public.corra_events_public as
  select e.id, e.creator_id, e.city_id, e.title, e.neighborhood, e.starts_at, e.duration_min,
         e.phase, e.reference_workout, e.accessible_route, e.capacity, e.is_official, e.is_featured,
         split_part(p.name, ' ', 1) as creator_first_name,
         (select count(*)::int from public.corra_event_participants ep where ep.event_id = e.id) as participant_count,
         public.corra_is_participant(e.id, auth.uid()) as joined
  from public.corra_events e
  join public.profiles p on p.id = e.creator_id
  where e.status = 'scheduled'
    and e.starts_at > now() - interval '3 hours'
    and public.corra_is_active(auth.uid())
    and not public.corra_blocked_between(auth.uid(), e.creator_id);

revoke all on public.corra_events_public from public, anon, authenticated;
grant select on public.corra_events_public to authenticated;

create function public.corra_event_detail(p_event uuid)
returns table (
  id uuid, creator_id uuid, city_id integer, title text, neighborhood text, meeting_point text,
  starts_at timestamptz, duration_min smallint, phase text, reference_workout jsonb,
  accessible_route boolean, capacity smallint, is_official boolean, status text,
  creator_first_name text, creator_events_done integer, creator_attendance_rate numeric,
  participant_count integer, joined boolean, muted boolean, attended boolean, activity_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.creator_id, e.city_id, e.title, e.neighborhood,
         case when me.user_id is not null then e.meeting_point end,
         e.starts_at, e.duration_min, e.phase, e.reference_workout, e.accessible_route,
         e.capacity, e.is_official, e.status,
         split_part(p.name, ' ', 1),
         (select count(*)::int from public.corra_events d where d.creator_id = e.creator_id and d.status = 'done'),
         (select round(avg(case when ep.attended then 1 else 0 end)::numeric, 2)
            from public.corra_event_participants ep
            join public.corra_events d on d.id = ep.event_id
            where ep.user_id = e.creator_id and d.status = 'done'),
         (select count(*)::int from public.corra_event_participants ep where ep.event_id = e.id),
         me.user_id is not null, coalesce(me.muted, false), me.attended, me.activity_id
  from public.corra_events e
  join public.profiles p on p.id = e.creator_id
  left join public.corra_event_participants me on me.event_id = e.id and me.user_id = auth.uid()
  where e.id = p_event
    and e.status <> 'removed'
    and public.corra_is_active(auth.uid())
    and not public.corra_blocked_between(auth.uid(), e.creator_id);
$$;

revoke all on function public.corra_event_detail(uuid) from public, anon;
grant execute on function public.corra_event_detail(uuid) to authenticated;

create function public.corra_event_people(p_event uuid)
returns table (user_id uuid, first_name text, avatar_path text, phase text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.user_id, split_part(p.name, ' ', 1),
         case when c.show_photo then p.avatar_path end, c.phase
  from public.corra_event_participants ep
  join public.corra_profiles c on c.user_id = ep.user_id
  join public.profiles p on p.id = ep.user_id
  where ep.event_id = p_event
    and public.corra_is_participant(p_event, auth.uid())
    and not public.corra_blocked_between(auth.uid(), ep.user_id)
  order by ep.joined_at;
$$;

revoke all on function public.corra_event_people(uuid) from public, anon;
grant execute on function public.corra_event_people(uuid) to authenticated;
