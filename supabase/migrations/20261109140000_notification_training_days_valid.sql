update public.notification_settings
set training_days = (
  select coalesce(array_agg(day order by day), '{}'::smallint[])
  from (
    select distinct day
    from unnest(training_days) as day
    order by day
    limit 7
  ) as kept_days
)
where not public.training_days_are_valid(training_days);

alter table public.notification_settings drop constraint if exists notification_settings_training_days_valid_check;

alter table public.notification_settings
  add constraint notification_settings_training_days_valid_check
  check (public.training_days_are_valid(training_days));
