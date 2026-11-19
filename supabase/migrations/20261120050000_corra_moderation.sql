create table public.corra_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  event_id uuid references public.corra_events (id) on delete set null,
  invite_id uuid references public.corra_invites (id) on delete set null,
  message_id uuid references public.corra_messages (id) on delete set null,
  reason text not null check (reason in ('harassment', 'violence', 'spam', 'fake', 'minor', 'other')),
  details text check (char_length(details) <= 500),
  context jsonb not null default '[]' check (jsonb_typeof(context) = 'array'),
  severity text not null check (severity in ('high', 'normal')),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed', 'appealed')),
  due_at timestamptz not null,
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  resolution text,
  created_at timestamptz not null default now()
);

create index corra_reports_status_due_idx on public.corra_reports (status, due_at);
create index corra_reports_target_idx on public.corra_reports (target_user_id);
create index corra_reports_reporter_idx on public.corra_reports (reporter_id);

alter table public.corra_reports enable row level security;

create policy "corra_reports_select_own"
  on public.corra_reports for select to authenticated
  using ((select auth.uid()) = reporter_id);

revoke all on public.corra_reports from public, anon, authenticated;
grant select (id, reason, status, created_at) on public.corra_reports to authenticated;

create table public.corra_banned_phones (
  phone_hash text primary key,
  banned_at timestamptz not null default now()
);

create table public.corra_moderators (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.corra_banned_phones enable row level security;
alter table public.corra_moderators enable row level security;
revoke all on public.corra_banned_phones from public, anon, authenticated;
revoke all on public.corra_moderators from public, anon, authenticated;

create function public.corra_is_moderator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.corra_moderators m where m.user_id = auth.uid());
$$;

create function public.corra_mod_queue()
returns table (
  id uuid, target_user_id uuid, target_first_name text, event_id uuid, invite_id uuid, message_id uuid,
  reason text, details text, context jsonb, severity text, status text, due_at timestamptz, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.corra_is_moderator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select r.id, r.target_user_id, split_part(p.name, ' ', 1), r.event_id, r.invite_id, r.message_id,
           r.reason, r.details, r.context, r.severity, r.status, r.due_at, r.created_at
    from public.corra_reports r
    left join public.profiles p on p.id = r.target_user_id
    where r.status in ('open', 'appealed')
    order by case r.severity when 'high' then 0 else 1 end, r.due_at
    limit 100;
end
$$;

create function public.corra_mod_resolve(p_report uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.corra_reports%rowtype;
  v_hash text;
begin
  if not public.corra_is_moderator() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_action not in ('dismiss', 'hide_message', 'suspend', 'ban', 'remove_event', 'reinstate') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  select * into v_report from public.corra_reports where id = p_report for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  if p_action = 'hide_message' and v_report.message_id is not null then
    update public.corra_messages set hidden = true where id = v_report.message_id;
  elsif p_action = 'suspend' and v_report.target_user_id is not null then
    update public.corra_profiles set status = 'suspended' where user_id = v_report.target_user_id and status <> 'banned';
  elsif p_action = 'reinstate' and v_report.target_user_id is not null then
    update public.corra_profiles set status = 'active' where user_id = v_report.target_user_id and status = 'suspended';
  elsif p_action = 'ban' and v_report.target_user_id is not null then
    update public.corra_profiles set status = 'banned' where user_id = v_report.target_user_id
      returning phone_hash into v_hash;
    if v_hash is not null then
      insert into public.corra_banned_phones (phone_hash) values (v_hash) on conflict do nothing;
    end if;
    update public.corra_events set status = 'removed'
      where creator_id = v_report.target_user_id and status = 'scheduled' and starts_at > now();
  elsif p_action = 'remove_event' and v_report.event_id is not null then
    update public.corra_events set status = 'removed' where id = v_report.event_id;
  end if;

  update public.corra_reports
    set status = case when p_action in ('dismiss', 'reinstate') then 'dismissed' else 'actioned' end,
        resolution = p_action,
        resolved_by = auth.uid(),
        resolved_at = now()
    where id = p_report;
end
$$;

create function public.corra_my_standing()
returns table (status text, report_id uuid, report_status text, resolution text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.status, r.id, r.status, r.resolution
  from public.corra_profiles c
  left join lateral (
    select x.id, x.status, x.resolution from public.corra_reports x
    where x.target_user_id = c.user_id and (x.status = 'appealed' or x.resolution in ('suspend', 'ban') or x.severity = 'high')
    order by x.created_at desc limit 1
  ) r on true
  where c.user_id = auth.uid();
$$;

create function public.corra_appeal(p_report uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.corra_reports
    set status = 'appealed', due_at = now() + interval '24 hours'
    where id = p_report and target_user_id = auth.uid() and status in ('open', 'actioned');
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end
$$;

revoke all on function public.corra_is_moderator() from public, anon;
revoke all on function public.corra_mod_queue() from public, anon;
revoke all on function public.corra_mod_resolve(uuid, text) from public, anon;
revoke all on function public.corra_my_standing() from public, anon;
revoke all on function public.corra_appeal(uuid) from public, anon;
grant execute on function public.corra_is_moderator() to authenticated;
grant execute on function public.corra_mod_queue() to authenticated;
grant execute on function public.corra_mod_resolve(uuid, text) to authenticated;
grant execute on function public.corra_my_standing() to authenticated;
grant execute on function public.corra_appeal(uuid) to authenticated;
