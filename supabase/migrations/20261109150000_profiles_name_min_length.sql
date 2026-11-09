update public.profiles set name = null where name is not null and char_length(name) < 2;

alter table public.profiles drop constraint if exists profiles_name_min_length_check;

alter table public.profiles
  add constraint profiles_name_min_length_check check (
    name is null or char_length(name) >= 2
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
  if char_length(v_name) < 2 or not public.profile_name_valid(v_name) then
    v_name := null;
  end if;
  insert into public.profiles (id, name)
  values (new.id, v_name)
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
