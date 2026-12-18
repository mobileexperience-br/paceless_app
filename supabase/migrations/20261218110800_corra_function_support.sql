create function public.corra_join_event(p_event uuid, p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.corra_events%rowtype;
  v_count int;
begin
  select * into v_event from public.corra_events where id = p_event for update;
  if not found or v_event.status <> 'scheduled' or v_event.starts_at <= now() then
    return 'unavailable';
  end if;
  if exists (select 1 from public.corra_event_participants where event_id = p_event and user_id = p_user) then
    return 'joined';
  end if;
  select count(*) into v_count from public.corra_event_participants where event_id = p_event;
  if v_count >= v_event.capacity then
    return 'full';
  end if;
  insert into public.corra_event_participants (event_id, user_id) values (p_event, p_user);
  return 'joined';
end
$$;

create function public.corra_claim_reminders()
returns table (id uuid, title text)
language sql
security definer
set search_path = ''
as $$
  update public.corra_events e
    set reminder_sent_at = now()
    where e.status = 'scheduled'
      and e.reminder_sent_at is null
      and e.starts_at > now()
      and e.starts_at <= now() + interval '2 hours'
    returning e.id, e.title;
$$;

create function public.corra_claim_checkins()
returns table (id uuid, title text)
language sql
security definer
set search_path = ''
as $$
  update public.corra_events e
    set checkin_sent_at = now()
    where e.status in ('scheduled', 'done')
      and e.checkin_sent_at is null
      and e.starts_at + make_interval(mins => e.duration_min) + interval '1 hour' <= now()
      and e.starts_at > now() - interval '2 days'
    returning e.id, e.title;
$$;

revoke all on function public.corra_join_event(uuid, uuid) from public, anon, authenticated;
revoke all on function public.corra_claim_reminders() from public, anon, authenticated;
revoke all on function public.corra_claim_checkins() from public, anon, authenticated;
grant execute on function public.corra_join_event(uuid, uuid) to service_role;
grant execute on function public.corra_claim_reminders() to service_role;
grant execute on function public.corra_claim_checkins() to service_role;

create extension if not exists pg_net;

create function public.corra_dispatch_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'corra_function_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'corra_cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-corra-secret', v_secret),
    body := jsonb_build_object('action', 'dispatch_reminders')
  );
end
$$;

revoke all on function public.corra_dispatch_reminders() from public, anon, authenticated;

select cron.schedule('corra_dispatch_reminders', '*/15 * * * *', 'select public.corra_dispatch_reminders()');

create function public.corra_my_blocks()
returns table (user_id uuid, first_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select b.blocked_id, split_part(p.name, ' ', 1)
  from public.corra_blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid()
  order by b.created_at desc;
$$;

revoke all on function public.corra_my_blocks() from public, anon;
grant execute on function public.corra_my_blocks() to authenticated;
