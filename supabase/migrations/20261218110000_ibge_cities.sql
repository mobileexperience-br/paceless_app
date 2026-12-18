create extension if not exists pg_trgm with schema extensions;

create table public.ibge_cities (
  id integer primary key check (id between 1000000 and 9999999),
  name text not null check (char_length(name) between 1 and 80),
  uf char(2) not null,
  search_name text not null
);

create index ibge_cities_search_name_trgm_idx
  on public.ibge_cities using gin (search_name extensions.gin_trgm_ops);

alter table public.ibge_cities enable row level security;

create policy "ibge_cities_select_authenticated"
  on public.ibge_cities for select
  to authenticated
  using (true);

revoke all on public.ibge_cities from public, anon, authenticated;
grant select on public.ibge_cities to authenticated;
