create or replace function public.keep_onboarding_completed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if old.onboarding_completed_at is not null then
      new.onboarding_completed_at := old.onboarding_completed_at;
    elsif new.onboarding_completed_at is not null then
      new.onboarding_completed_at := now();
    end if;
  end if;
  return new;
end;
$$;
