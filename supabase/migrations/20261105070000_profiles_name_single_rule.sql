create or replace function public.profile_name_clean(value text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(
    regexp_replace(value, '[  ]', ' ', 'g'),
    '^[[:space:][:cntrl:]­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯⠀　ㅤ︀-️﻿￹-￼̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯\U000E0000-\U000E007F]+|[[:space:][:cntrl:]­͏؜ᅟᅠ឴឵᠋-᠏​-‏‪-‮⁠-⁯⠀　ㅤ︀-️﻿￹-￼̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯\U000E0000-\U000E007F]+$',
    '',
    'g'
  );
$$;

create or replace function public.profile_name_valid(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is null or (
    value !~ '[[:cntrl:]]'
    and value !~ '[​‎‏‪-‮⁦-⁩\U000E0000-\U000E007F]'
    and value ~ '[[:alnum:]]'
  );
$$;

alter table public.profiles drop constraint if exists profiles_name_not_blank_check;

update public.profiles
set name = nullif(public.profile_name_clean(name), '')
where name is not null
  and name is distinct from public.profile_name_clean(name);

update public.profiles
set name = null
where name is not null
  and not public.profile_name_valid(name);

create or replace function public.profiles_trim_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is not null then
    new.name := public.profile_name_clean(new.name);
  end if;
  return new;
end;
$$;

alter table public.profiles
  add constraint profiles_name_not_blank_check check (
    name is null
    or (name = public.profile_name_clean(name) and public.profile_name_valid(name))
  );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := public.profile_name_clean(left(coalesce(new.raw_user_meta_data ->> 'name', ''), 80));
  if v_name = '' or not public.profile_name_valid(v_name) then
    v_name := null;
  end if;
  insert into public.profiles (id, name)
  values (new.id, v_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
