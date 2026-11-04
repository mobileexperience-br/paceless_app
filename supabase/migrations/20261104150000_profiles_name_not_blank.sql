update public.profiles
set name = null
where name is not null and length(btrim(name)) = 0;

alter table public.profiles
  add constraint profiles_name_not_blank_check check (name is null or length(btrim(name)) > 0);
