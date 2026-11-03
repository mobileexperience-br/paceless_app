alter table public.subscriptions
  add column if not exists event_timestamp_ms bigint;
