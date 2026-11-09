update public.notification_settings
set training_days = (
  select coalesce(array_agg(distinct day order by day), '{}'::smallint[])
  from unnest(training_days) as day
)
where not public.training_days_are_valid(training_days);

alter table public.notification_settings
  add constraint notification_settings_training_days_valid_check
  check (public.training_days_are_valid(training_days));
