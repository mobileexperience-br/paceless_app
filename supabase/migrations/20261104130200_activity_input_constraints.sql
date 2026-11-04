alter table public.activities drop constraint if exists activities_speed_limit;

alter table public.activities
  add constraint activities_speed_limit
    check (
      distance_meters is null
      or (duration_seconds > 0 and distance_meters / duration_seconds <= 12)
      or (duration_seconds = 0 and distance_meters <= 50)
    ) not valid;

alter table public.activities drop constraint if exists activities_external_id_max_length;
alter table public.activities drop constraint if exists activities_source_name_not_blank;

alter table public.activities
  add constraint activities_external_id_max_length
    check (external_id is null or char_length(external_id) <= 255) not valid,
  add constraint activities_source_name_not_blank
    check (source_name is null or char_length(btrim(source_name)) > 0) not valid;

alter table public.activities validate constraint activities_external_id_max_length;
alter table public.activities validate constraint activities_source_name_not_blank;
alter table public.activities validate constraint activities_source_name_max_length;
