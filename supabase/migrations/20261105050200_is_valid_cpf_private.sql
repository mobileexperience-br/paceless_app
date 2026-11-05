alter table public.profiles drop constraint if exists profiles_cpf_check;

create or replace function public.profiles_validate_cpf()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.cpf is not null and not public.is_valid_cpf(new.cpf) then
    raise exception 'cpf_rejected' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_validate_cpf on public.profiles;

create trigger profiles_validate_cpf
  before insert or update of cpf on public.profiles
  for each row execute function public.profiles_validate_cpf();

revoke all on function public.is_valid_cpf(text) from public, anon, authenticated;
