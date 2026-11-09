create or replace function public.keep_onboarding_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated'
    and old.onboarding_completed_at is not null
    and new.onboarding_completed_at is null then
    new.onboarding_completed_at := old.onboarding_completed_at;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_keep_onboarding_completed on public.profiles;

create trigger profiles_keep_onboarding_completed
before update on public.profiles
for each row
execute function public.keep_onboarding_completed_at();
