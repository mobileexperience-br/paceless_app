create or replace function public.profiles_guard_client_cpf_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    raise exception 'cpf_rejected' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_client_cpf_insert on public.profiles;

create trigger profiles_guard_client_cpf_insert
  before insert on public.profiles
  for each row
  when (new.cpf is not null)
  execute function public.profiles_guard_client_cpf_insert();
