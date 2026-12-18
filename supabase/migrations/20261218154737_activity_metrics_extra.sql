alter table public.activity_samples
  add column power_w smallint check (power_w between 0 and 3000),
  add column temperature_c real check (temperature_c between -60 and 70);

alter table public.activities
  add column calories_kcal integer check (calories_kcal between 0 and 20000),
  add column steps integer check (steps between 0 and 500000),
  add column avg_cadence_spm real check (avg_cadence_spm between 0 and 300),
  add column max_cadence_spm real check (max_cadence_spm between 0 and 300),
  add column max_speed_mps real check (max_speed_mps between 0 and 20),
  add column elevation_gain_m real check (elevation_gain_m between 0 and 20000),
  add column elevation_loss_m real check (elevation_loss_m between 0 and 20000),
  add column laps jsonb check (laps is null or (jsonb_typeof(laps) = 'array' and jsonb_array_length(laps) <= 500));
