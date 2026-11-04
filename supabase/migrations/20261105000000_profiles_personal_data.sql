alter table public.profiles
  add column if not exists birth_date date,
  add column if not exists sex text,
  add column if not exists height_cm smallint,
  add column if not exists weight_kg numeric(5, 1),
  add column if not exists cpf text;

create function public.is_valid_cpf(p_cpf text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  total integer;
  remainder integer;
  first_digit integer;
  second_digit integer;
  position integer;
begin
  if p_cpf is null or p_cpf !~ '^[0-9]{11}$' or p_cpf ~ '^(.)\1{10}$' then
    return false;
  end if;

  total := 0;
  for position in 1..9 loop
    total := total + substr(p_cpf, position, 1)::integer * (11 - position);
  end loop;
  remainder := total % 11;
  first_digit := case when remainder < 2 then 0 else 11 - remainder end;

  total := 0;
  for position in 1..10 loop
    total := total + substr(p_cpf, position, 1)::integer * (12 - position);
  end loop;
  remainder := total % 11;
  second_digit := case when remainder < 2 then 0 else 11 - remainder end;

  return first_digit = substr(p_cpf, 10, 1)::integer
    and second_digit = substr(p_cpf, 11, 1)::integer;
end;
$$;

alter table public.profiles
  add constraint profiles_sex_check
    check (sex is null or sex in ('male', 'female', 'prefer_not_to_say')),
  add constraint profiles_height_cm_check
    check (height_cm is null or height_cm between 100 and 250),
  add constraint profiles_weight_kg_check
    check (weight_kg is null or weight_kg between 30 and 300),
  add constraint profiles_birth_date_floor_check
    check (birth_date is null or birth_date >= date '1900-01-01'),
  add constraint profiles_cpf_check
    check (cpf is null or public.is_valid_cpf(cpf));

create unique index profiles_cpf_key on public.profiles (cpf) where cpf is not null;

create function public.profiles_validate_birth_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date is not null
    and (tg_op = 'INSERT' or new.birth_date is distinct from old.birth_date)
    and (new.birth_date > current_date - interval '13 years'
      or new.birth_date <= current_date - interval '101 years') then
    raise exception 'birth_date_out_of_range' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger profiles_validate_birth_date
  before insert or update of birth_date on public.profiles
  for each row execute function public.profiles_validate_birth_date();

create function public.profiles_lock_cpf()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.cpf is not null and new.cpf is distinct from old.cpf then
    raise exception 'cpf_locked' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger profiles_lock_cpf
  before update of cpf on public.profiles
  for each row execute function public.profiles_lock_cpf();

grant update (birth_date, sex, height_cm, weight_kg, cpf) on public.profiles to authenticated;
