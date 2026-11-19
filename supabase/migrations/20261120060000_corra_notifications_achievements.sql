alter table public.notification_settings
  add column corra_event_updates boolean not null default true,
  add column corra_messages boolean not null default true,
  add column corra_reminders boolean not null default true;

alter table public.achievements drop constraint if exists achievements_metric_check;
alter table public.achievements add constraint achievements_metric_check check (metric in (
  'distance_meters', 'duration_seconds', 'activities_count', 'weeks_met', 'corra_events', 'corra_pairs'
));

insert into public.achievements (code, title, description, kind, metric, threshold) values
  ('corra_first_event', 'Primeira corrida em grupo', 'Compareceu ao primeiro evento do Corra Junto.', 'milestone', 'corra_events', 1),
  ('corra_five_events', 'Cinco corridas em grupo', 'Compareceu a cinco eventos do Corra Junto.', 'milestone', 'corra_events', 5),
  ('corra_first_pair', 'Primeira dupla', 'Correu com alguém e as duas pessoas confirmaram.', 'milestone', 'corra_pairs', 1)
on conflict (code) do nothing;

create function public.corra_award_event_badges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if new.attended is not true or new.activity_id is null
     or (old.attended is true and old.activity_id is not null) then
    return new;
  end if;
  select count(*) into v_count from public.corra_event_participants
    where user_id = new.user_id and attended and activity_id is not null;
  insert into public.user_achievements (user_id, achievement_id, activity_id)
  select new.user_id, a.id, new.activity_id
  from public.achievements a
  where a.metric = 'corra_events' and a.threshold <= v_count
  on conflict (user_id, achievement_id) do nothing;
  return new;
end
$$;

create trigger corra_event_participants_award
  after update on public.corra_event_participants
  for each row execute function public.corra_award_event_badges();

create function public.corra_award_pair_badges()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status <> 'done' or old.status = 'done' then
    return new;
  end if;
  insert into public.user_achievements (user_id, achievement_id)
  select u.id, a.id
  from (values (new.sender_id), (new.recipient_id)) as u (id)
  cross join public.achievements a
  where a.metric = 'corra_pairs'
    and a.threshold <= (
      select count(*) from public.corra_invites i
      where i.status = 'done' and u.id in (i.sender_id, i.recipient_id)
    )
  on conflict (user_id, achievement_id) do nothing;
  return new;
end
$$;

create trigger corra_invites_award
  after update on public.corra_invites
  for each row execute function public.corra_award_pair_badges();

revoke all on function public.corra_award_event_badges() from public, anon, authenticated;
revoke all on function public.corra_award_pair_badges() from public, anon, authenticated;
revoke all on function public.corra_guard_checkin() from public, anon, authenticated;
revoke all on function public.corra_guard_creator_leave() from public, anon, authenticated;
