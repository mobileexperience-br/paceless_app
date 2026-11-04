alter table public.activities drop constraint if exists activities_duration_limit_check;
alter table public.activities
  add constraint activities_duration_limit_check check (duration_seconds <= 86400);

create function public.reject_future_onboarding()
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

create trigger profiles_onboarding_not_future
  before insert or update of onboarding_completed_at on public.profiles
  for each row execute function public.reject_future_onboarding();
