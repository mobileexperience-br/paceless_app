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
      if new.onboarding_completed_at < now() - interval '5 minutes'
        or new.onboarding_completed_at > now() + interval '5 minutes' then
        raise exception 'onboarding_completed_at_out_of_range' using errcode = 'P0001';
      end if;
      new.onboarding_completed_at := now();
    end if;
  end if;
  return new;
end;
$$;
