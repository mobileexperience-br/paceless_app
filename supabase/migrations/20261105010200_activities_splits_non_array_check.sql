alter table public.activities drop constraint if exists activities_splits_max_length;
alter table public.activities drop constraint if exists activities_json_size_max;

alter table public.activities
  add constraint activities_splits_max_length
    check (
      splits is null
      or (case when jsonb_typeof(splits) = 'array' then jsonb_array_length(splits) <= 1000 else false end)
    ) not valid,
  add constraint activities_json_size_max
    check (
      coalesce(pg_column_size(route), 0) <= 1048576
      and coalesce(pg_column_size(splits), 0) <= 1048576
    ) not valid;
