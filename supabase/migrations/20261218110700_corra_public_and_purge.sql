create function public.corra_can_view_city(p_city integer)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.corra_profiles c
    where c.user_id = auth.uid() and c.city_id = p_city
  ) or (
    public.corra_feature_allowed('travel_mode')
    and exists (
      select 1 from public.corra_trips t
      where t.user_id = auth.uid() and t.city_id = p_city and t.ends_on >= current_date
    )
  );
$$;

revoke all on function public.corra_can_view_city(integer) from public, anon;
grant execute on function public.corra_can_view_city(integer) to authenticated;

create function public.corra_public_profiles(p_city integer, p_phase text default null)
returns table (
  user_id uuid, first_name text, avatar_path text, phase text, plan_week smallint,
  city_id integer, events_attended integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_limit int;
begin
  if not public.corra_is_active(v_user) or not public.corra_can_view_city(p_city) then
    return;
  end if;
  select coalesce(l.value, 30) into v_limit from public.corra_limits l
    where l.key = 'people_searches_per_hour'
      and l.tier = case when public.corra_is_premium(v_user) then 'premium' else 'free' end;
  update public.corra_profiles c
    set people_searches = case when c.people_window_start < now() - interval '1 hour' then 1 else c.people_searches + 1 end,
        people_window_start = case when c.people_window_start < now() - interval '1 hour' then now() else c.people_window_start end
    where c.user_id = v_user;
  if exists (select 1 from public.corra_profiles c where c.user_id = v_user and c.people_searches > coalesce(v_limit, 30)) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return query
    select c.user_id, split_part(p.name, ' ', 1),
           case when c.show_photo then p.avatar_path end,
           c.phase, c.plan_week, c.city_id,
           (select count(*)::int from public.corra_event_participants ep
              where ep.user_id = c.user_id and ep.attended and ep.activity_id is not null)
    from public.corra_profiles c
    join public.profiles p on p.id = c.user_id
    where c.status = 'active'
      and c.user_id <> v_user
      and (c.city_id = p_city or exists (
        select 1 from public.corra_trips t
        where t.user_id = c.user_id and t.city_id = p_city
          and current_date between t.starts_on and t.ends_on))
      and (p_phase is null or c.phase = p_phase)
      and not public.corra_blocked_between(v_user, c.user_id)
    order by c.updated_at desc
    limit 50;
end
$$;

create function public.corra_public_profile(p_user uuid)
returns table (
  user_id uuid, first_name text, avatar_path text, phase text, plan_week smallint,
  city_id integer, city_name text, events_attended integer, badges text[]
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.user_id, split_part(p.name, ' ', 1),
         case when c.show_photo then p.avatar_path end,
         c.phase, c.plan_week, c.city_id, ci.name,
         (select count(*)::int from public.corra_event_participants ep
            where ep.user_id = c.user_id and ep.attended and ep.activity_id is not null),
         coalesce((select array_agg(a.code order by ua.earned_at)
            from public.user_achievements ua
            join public.achievements a on a.id = ua.achievement_id
            where ua.user_id = c.user_id and a.code like 'corra\_%'), '{}')
  from public.corra_profiles c
  join public.profiles p on p.id = c.user_id
  join public.ibge_cities ci on ci.id = c.city_id
  where c.user_id = p_user
    and c.status = 'active'
    and public.corra_is_active(auth.uid())
    and not public.corra_blocked_between(auth.uid(), c.user_id);
$$;

create function public.corra_delete_my_data()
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
  update public.corra_reports set reporter_id = null where reporter_id = v_user;
  delete from public.corra_messages where author_id = v_user;
  update public.corra_events set status = 'cancelled' where creator_id = v_user and status = 'scheduled';
  delete from public.corra_event_participants where user_id = v_user;
  delete from public.corra_invites where v_user in (sender_id, recipient_id);
  delete from public.corra_trips where user_id = v_user;
  delete from public.corra_blocks where blocker_id = v_user;
  delete from public.corra_city_watch where user_id = v_user;
  delete from public.corra_ratings where rater_id = v_user;
  delete from public.corra_profiles where user_id = v_user and status not in ('suspended', 'banned');
end
$$;

create function public.corra_purge()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.corra_events set status = 'done'
    where status = 'scheduled' and starts_at + make_interval(mins => duration_min) < now();
  update public.corra_invites set status = 'expired'
    where status = 'pending' and starts_at < now();
  delete from public.corra_messages m
    using public.corra_events e
    where m.event_id = e.id and e.starts_at < now() - interval '90 days';
  delete from public.corra_messages m
    using public.corra_invites i
    where m.invite_id = i.id
      and greatest(i.starts_at, coalesce(i.last_message_at, i.starts_at)) < now() - interval '90 days';
  delete from public.corra_trips where ends_on < current_date;
end
$$;

revoke all on function public.corra_public_profiles(integer, text) from public, anon;
revoke all on function public.corra_public_profile(uuid) from public, anon;
revoke all on function public.corra_delete_my_data() from public, anon;
revoke all on function public.corra_purge() from public, anon, authenticated;
grant execute on function public.corra_public_profiles(integer, text) to authenticated;
grant execute on function public.corra_public_profile(uuid) to authenticated;
grant execute on function public.corra_delete_my_data() to authenticated;

create extension if not exists pg_cron;

select cron.schedule('corra_purge_daily', '15 3 * * *', 'select public.corra_purge()');
