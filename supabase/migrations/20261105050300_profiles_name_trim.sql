update public.profiles
set name = regexp_replace(name, '^[[:space:]]+|[[:space:]]+$', '', 'g')
where name ~ '^[[:space:]]|[[:space:]]$';

create function public.profiles_trim_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.name is not null then
    new.name := regexp_replace(new.name, '^[[:space:]]+|[[:space:]]+$', '', 'g');
  end if;
  return new;
end;
$$;

create trigger profiles_trim_name
  before insert or update of name on public.profiles
  for each row execute function public.profiles_trim_name();
