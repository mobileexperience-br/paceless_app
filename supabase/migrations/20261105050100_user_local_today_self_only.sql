create or replace function public.user_local_today(p_user uuid)
returns date
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_timezone text;
begin
  if p_user is null or p_user is distinct from (select auth.uid()) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select ns.timezone into v_timezone
  from public.notification_settings ns
  where ns.user_id = p_user;

  if v_timezone is null or not exists (select 1 from pg_timezone_names where name = v_timezone) then
    v_timezone := 'America/Sao_Paulo';
  end if;

  return (now() at time zone v_timezone)::date;
end;
$$;

revoke all on function public.user_local_today(uuid) from public, anon;
grant execute on function public.user_local_today(uuid) to authenticated;
