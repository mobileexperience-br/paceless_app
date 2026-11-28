delete from public.watch_connections
where access_token not like 'v1.%'
   or (refresh_token is not null and refresh_token not like 'v1.%');

alter table public.watch_connections drop constraint if exists watch_connections_tokens_encrypted;
alter table public.watch_connections
  add constraint watch_connections_tokens_encrypted
    check (access_token like 'v1.%' and (refresh_token is null or refresh_token like 'v1.%'));
