create or replace function public.route_points_valid(p_route jsonb)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_point jsonb;
begin
  if p_route is null then
    return true;
  end if;
  if jsonb_typeof(p_route) <> 'array' or jsonb_array_length(p_route) > 20000 then
    return false;
  end if;
  for v_point in select value from jsonb_array_elements(p_route) loop
    if jsonb_typeof(v_point) is distinct from 'object' then
      return false;
    end if;
    if jsonb_typeof(v_point -> 'latitude') is distinct from 'number'
      or jsonb_typeof(v_point -> 'longitude') is distinct from 'number' then
      return false;
    end if;
    if (v_point ->> 'latitude')::numeric not between -90 and 90 then
      return false;
    end if;
    if (v_point ->> 'longitude')::numeric not between -180 and 180 then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

do $$
begin
  if exists (select 1 from public.activities where not public.route_points_valid(route)) then
    raise exception 'existing activities have invalid route points';
  end if;
end
$$;

alter table public.activities drop constraint if exists activities_route_max_length;
alter table public.activities
  add constraint activities_route_max_length check (public.route_points_valid(route));
