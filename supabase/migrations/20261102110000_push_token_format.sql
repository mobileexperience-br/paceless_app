create or replace function public.register_push_token(p_token text, p_platform text, p_device_id text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if p_token is null or p_token !~ '^Expo(nent)?PushToken\[.+\]$' then
    raise exception 'invalid push token' using errcode = '22023';
  end if;

  insert into public.push_tokens (user_id, expo_token, platform, device_id)
  values (v_user, p_token, p_platform, p_device_id)
  on conflict (expo_token) do update
  set user_id = excluded.user_id,
      platform = excluded.platform,
      device_id = excluded.device_id,
      updated_at = now();
end;
$$;

revoke execute on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;
