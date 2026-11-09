alter table public.profiles
  drop constraint if exists profiles_training_days_match_frequency_check;

alter table public.profiles
  add constraint profiles_training_days_match_frequency_check
  check (
    onboarding_completed_at is null
    or (
      cardinality(training_days) >= 1
      and days_per_week is not null
      and (
        (days_per_week = 'two' and cardinality(training_days) = 2)
        or (days_per_week = 'three' and cardinality(training_days) = 3)
        or (days_per_week = 'four' and cardinality(training_days) = 4)
        or (days_per_week = 'five_plus' and cardinality(training_days) >= 5)
      )
    )
  );
