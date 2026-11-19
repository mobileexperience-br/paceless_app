create function public.corra_set_city(p_city integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.corra_profiles%rowtype;
begin
  select * into v_profile from public.corra_profiles where user_id = v_user for update;
  if not found or v_profile.status not in ('active', 'paused') then
    raise exception 'not_active' using errcode = '42501';
  end if;
  if v_profile.city_id = p_city then
    return;
  end if;
  if not exists (select 1 from public.ibge_cities where id = p_city) then
    raise exception 'invalid_body' using errcode = '22023';
  end if;
  if v_profile.city_changed_at > now() - interval '30 days' then
    raise exception 'city_cooldown' using errcode = 'P0001';
  end if;
  update public.corra_profiles
    set city_id = p_city, city_changed_at = now()
    where user_id = v_user;
end
$$;

revoke all on function public.corra_set_city(integer) from public, anon;
grant execute on function public.corra_set_city(integer) to authenticated;

create function public.corra_city_events(p_city integer, p_accessible_only boolean default false)
returns table (
  id uuid, creator_id uuid, city_id integer, title text, neighborhood text, starts_at timestamptz,
  duration_min smallint, phase text, reference_workout jsonb, accessible_route boolean, capacity smallint,
  is_official boolean, is_featured boolean, creator_first_name text, participant_count integer, joined boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.corra_is_active(auth.uid()) or not public.corra_can_view_city(p_city) then
    return;
  end if;
  if p_accessible_only and not public.corra_feature_allowed('advanced_filters') then
    raise exception 'premium_required' using errcode = '42501';
  end if;
  return query
    select e.id, e.creator_id, e.city_id, e.title, e.neighborhood, e.starts_at, e.duration_min,
           e.phase, e.reference_workout, e.accessible_route, e.capacity, e.is_official, e.is_featured,
           split_part(p.name, ' ', 1),
           (select count(*)::int from public.corra_event_participants ep where ep.event_id = e.id),
           public.corra_is_participant(e.id, auth.uid())
    from public.corra_events e
    join public.profiles p on p.id = e.creator_id
    where e.city_id = p_city
      and e.status = 'scheduled'
      and e.starts_at > now() - interval '3 hours'
      and (not p_accessible_only or e.accessible_route)
      and not public.corra_blocked_between(auth.uid(), e.creator_id);
end
$$;

revoke all on function public.corra_city_events(integer, boolean) from public, anon;
grant execute on function public.corra_city_events(integer, boolean) to authenticated;
