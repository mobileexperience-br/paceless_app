do $$
begin
  if exists (select 1 from public.activities where duration_seconds > 86400) then
    raise exception 'existing activities exceed the 24 h duration limit';
  end if;
end
$$;

alter table public.activities drop constraint if exists activities_duration_limit_check;
alter table public.activities
  add constraint activities_duration_limit_check check (duration_seconds <= 86400);

create or replace function public.reject_future_onboarding()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.onboarding_completed_at > now() + interval '5 minutes' then
    raise exception 'invalid onboarding date' using errcode = '22023';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_onboarding_not_future on public.profiles;

create trigger profiles_onboarding_not_future
  before insert or update of onboarding_completed_at on public.profiles
  for each row execute function public.reject_future_onboarding();
