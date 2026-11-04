create index if not exists activities_user_id_created_at_idx
  on public.activities (user_id, created_at);

create or replace function public.enforce_activity_daily_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  for v_user in select distinct n.user_id from new_rows n loop
    if (
      select count(*)
      from public.activities a
      where a.user_id = v_user
        and a.created_at > now() - interval '1 day'
    ) > 200 then
      raise exception 'activity_quota_exceeded' using errcode = 'P0001';
    end if;
  end loop;
  return null;
end;
$$;

revoke execute on function public.enforce_activity_daily_quota() from public, anon, authenticated;

drop trigger if exists activities_daily_quota on public.activities;

create trigger activities_daily_quota
after insert on public.activities
referencing new table as new_rows
for each statement
execute function public.enforce_activity_daily_quota();
