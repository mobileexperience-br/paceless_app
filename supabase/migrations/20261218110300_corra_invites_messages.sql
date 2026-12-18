create table public.corra_invites (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  starts_at timestamptz not null,
  meeting_point text not null check (char_length(meeting_point) between 3 and 140),
  city_id integer not null references public.ibge_cities (id),
  note text check (char_length(note) <= 200),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired', 'done')),
  sender_confirmed_at timestamptz,
  recipient_confirmed_at timestamptz,
  last_message_at timestamptz,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index corra_invites_recipient_status_idx on public.corra_invites (recipient_id, status);
create index corra_invites_sender_created_idx on public.corra_invites (sender_id, created_at);

create trigger corra_invites_set_updated_at
  before update on public.corra_invites
  for each row execute function public.set_updated_at();

alter table public.corra_invites enable row level security;

create policy "corra_invites_select_party"
  on public.corra_invites for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));

create policy "corra_invites_update_party"
  on public.corra_invites for update to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id))
  with check ((select auth.uid()) in (sender_id, recipient_id));

revoke all on public.corra_invites from public, anon, authenticated;
grant select on public.corra_invites to authenticated;
grant update (status, sender_confirmed_at, recipient_confirmed_at) on public.corra_invites to authenticated;

create function public.corra_guard_invite_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if current_user = 'authenticated' then
    if new.status <> old.status then
      if not (
        (v_user = old.recipient_id and old.status = 'pending' and new.status in ('accepted', 'declined'))
        or (v_user = old.sender_id and old.status in ('pending', 'accepted') and new.status = 'cancelled')
      ) then
        raise exception 'invalid_transition' using errcode = '42501';
      end if;
    end if;
    if new.sender_confirmed_at is distinct from old.sender_confirmed_at
       and (v_user <> old.sender_id or old.sender_confirmed_at is not null or old.status <> 'accepted'
            or now() < old.starts_at) then
      raise exception 'invalid_confirmation' using errcode = '42501';
    end if;
    if new.recipient_confirmed_at is distinct from old.recipient_confirmed_at
       and (v_user <> old.recipient_id or old.recipient_confirmed_at is not null or old.status <> 'accepted'
            or now() < old.starts_at) then
      raise exception 'invalid_confirmation' using errcode = '42501';
    end if;
    if new.sender_confirmed_at is not null and new.sender_confirmed_at is distinct from old.sender_confirmed_at then
      new.sender_confirmed_at := now();
    end if;
    if new.recipient_confirmed_at is not null and new.recipient_confirmed_at is distinct from old.recipient_confirmed_at then
      new.recipient_confirmed_at := now();
    end if;
  end if;
  if new.status = 'accepted' and new.sender_confirmed_at is not null and new.recipient_confirmed_at is not null then
    new.status := 'done';
  end if;
  return new;
end
$$;

create trigger corra_invites_guard_update
  before update on public.corra_invites
  for each row execute function public.corra_guard_invite_update();

create table public.corra_messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.corra_events (id) on delete cascade,
  invite_id uuid references public.corra_invites (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  check ((event_id is null) <> (invite_id is null))
);

create index corra_messages_event_created_idx on public.corra_messages (event_id, created_at);
create index corra_messages_invite_created_idx on public.corra_messages (invite_id, created_at);
create index corra_messages_author_created_idx on public.corra_messages (author_id, created_at);

alter table public.corra_messages enable row level security;

create policy "corra_messages_select_member"
  on public.corra_messages for select to authenticated
  using (
    hidden = false
    and not public.corra_blocked_between((select auth.uid()), author_id)
    and (
      (event_id is not null and public.corra_is_participant(event_id, (select auth.uid())))
      or (invite_id is not null and exists (
        select 1 from public.corra_invites i
        where i.id = invite_id
          and i.status in ('accepted', 'done')
          and (select auth.uid()) in (i.sender_id, i.recipient_id)
      ))
    )
  );

revoke all on public.corra_messages from public, anon, authenticated;
grant select on public.corra_messages to authenticated;
