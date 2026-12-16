alter table public.activity_samples
  add column speed_mps real check (speed_mps between 0 and 20),
  add column elevation_m real check (elevation_m between -500 and 9000),
  add column distance_m real check (distance_m between 0 and 1000000),
  add column cadence_spm smallint check (cadence_spm between 0 and 300);
