create function public.corra_limit_value(p_user uuid, p_key text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select l.value from public.corra_limits l
  where l.key = p_key
    and l.tier = case when public.corra_is_premium(p_user) then 'premium' else 'free' end;
$$;

create function public.corra_require_within(p_user uuid, p_key text, p_used integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := public.corra_limit_value(p_user, p_key);
begin
  if v_limit is not null and p_used >= v_limit then
    raise exception 'limit_reached' using errcode = 'P0001';
  end if;
end
$$;

create function public.corra_lock_user(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  select pg_advisory_xact_lock(hashtextextended('corra_limits:' || p_user::text, 0));
$$;

create function public.corra_enforce_event_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week timestamptz := date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  perform public.corra_lock_user(new.creator_id);
  perform public.corra_require_within(new.creator_id, 'future_events_created', (
    select count(*)::int from public.corra_events e
    where e.creator_id = new.creator_id and e.status = 'scheduled' and e.starts_at > now()));
  perform public.corra_require_within(new.creator_id, 'events_created_per_week', (
    select count(*)::int from public.corra_events e
    where e.creator_id = new.creator_id and e.created_at >= v_week));
  return new;
end
$$;

create trigger corra_events_enforce_limits
  before insert on public.corra_events
  for each row execute function public.corra_enforce_event_limits();

create function public.corra_enforce_invite_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_week timestamptz := date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  perform public.corra_lock_user(new.sender_id);
  perform public.corra_require_within(new.sender_id, 'invites_per_week', (
    select count(*)::int from public.corra_invites i
    where i.sender_id = new.sender_id and i.created_at >= v_week));
  return new;
end
$$;

create trigger corra_invites_enforce_limits
  before insert on public.corra_invites
  for each row execute function public.corra_enforce_invite_limits();

create function public.corra_enforce_join_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.corra_events e where e.id = new.event_id and e.creator_id = new.user_id) then
    return new;
  end if;
  perform public.corra_lock_user(new.user_id);
  perform public.corra_require_within(new.user_id, 'future_events_joined', (
    select count(*)::int from public.corra_event_participants ep
    join public.corra_events e on e.id = ep.event_id
    where ep.user_id = new.user_id and e.status = 'scheduled' and e.starts_at > now()));
  return new;
end
$$;

create trigger corra_event_participants_enforce_limits
  before insert on public.corra_event_participants
  for each row execute function public.corra_enforce_join_limits();

revoke all on function public.corra_limit_value(uuid, text) from public, anon, authenticated;
revoke all on function public.corra_require_within(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.corra_lock_user(uuid) from public, anon, authenticated;
revoke all on function public.corra_enforce_event_limits() from public, anon, authenticated;
revoke all on function public.corra_enforce_invite_limits() from public, anon, authenticated;
revoke all on function public.corra_enforce_join_limits() from public, anon, authenticated;
