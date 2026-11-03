alter table public.activities drop constraint if exists activities_route_max_length;
alter table public.activities drop constraint if exists activities_splits_max_length;
alter table public.activities drop constraint if exists activities_source_name_max_length;

alter table public.activities
  add constraint activities_route_max_length
    check (route is null or (jsonb_typeof(route) = 'array' and jsonb_array_length(route) <= 20000)) not valid,
  add constraint activities_splits_max_length
    check (splits is null or (jsonb_typeof(splits) = 'array' and jsonb_array_length(splits) <= 1000)) not valid,
  add constraint activities_source_name_max_length
    check (char_length(source_name) <= 200) not valid;
