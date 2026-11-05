revoke insert (cpf), update (cpf) on public.profiles from authenticated;

create function public.set_own_cpf(p_cpf text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_cpf text;
begin
  if auth.uid() is null or not public.is_valid_cpf(p_cpf) then
    raise exception 'cpf_rejected' using errcode = 'P0001';
  end if;

  select cpf into current_cpf
  from public.profiles
  where id = auth.uid()
  for update;

  if current_cpf is not null then
    raise exception 'cpf_locked' using errcode = 'P0001';
  end if;

  begin
    update public.profiles
    set cpf = p_cpf
    where id = auth.uid();
  exception
    when unique_violation then
      raise exception 'cpf_rejected' using errcode = 'P0001';
  end;

  if not found then
    raise exception 'cpf_rejected' using errcode = 'P0001';
  end if;
end;
$$;

revoke all on function public.set_own_cpf(text) from public, anon;
grant execute on function public.set_own_cpf(text) to authenticated;
