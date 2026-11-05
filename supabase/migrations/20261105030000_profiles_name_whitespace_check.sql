update public.profiles
set name = null
where name is not null and name ~ '^[[:space:] ]*$';

alter table public.profiles drop constraint if exists profiles_name_not_blank_check;

alter table public.profiles
  add constraint profiles_name_not_blank_check check (name is null or name !~ '^[[:space:] ]*$');
