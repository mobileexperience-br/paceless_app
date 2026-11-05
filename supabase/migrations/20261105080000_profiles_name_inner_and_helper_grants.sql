create or replace function public.profile_name_valid(value text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select value is null or (
    value !~ '[[:cntrl:]]'
    and value !~ '[؜᠎​‎‏‪-‮⁠-⁯﻿-\U000E0000-\U000E007F\U000F0000-\U0010FFFF]'
    and value ~ '[[:alnum:]]'
  );
$$;

update public.profiles
set name = null
where name is not null
  and not public.profile_name_valid(name);

create or replace function public.profiles_trim_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.name is not null then
    new.name := public.profile_name_clean(new.name);
  end if;
  return new;
end;
$$;

revoke execute on function public.profile_name_clean(text) from public, anon, authenticated;
revoke execute on function public.profile_name_valid(text) from public, anon, authenticated;
revoke execute on function public.profiles_trim_name() from public, anon, authenticated;
