alter table public.profiles drop constraint if exists profiles_name_not_blank_check;

create or replace function public.profiles_trim_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.name is not null then
    new.name := public.profile_name_clean(new.name);
    if not public.profile_name_valid(new.name) then
      raise exception 'profiles_name_not_blank_check'
        using errcode = '23514', constraint = 'profiles_name_not_blank_check';
    end if;
  end if;
  return new;
end;
$$;
