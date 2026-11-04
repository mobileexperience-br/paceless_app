create or replace function public.clamp_future_onboarding()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.onboarding_completed_at > now() then
    new.onboarding_completed_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_onboarding_not_future on public.profiles;

create trigger profiles_onboarding_clamp_future
  before insert or update of onboarding_completed_at on public.profiles
  for each row execute function public.clamp_future_onboarding();

drop function if exists public.reject_future_onboarding();
