drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and (avatar_path is null or avatar_path ~ ('^' || (select auth.uid())::text || '/[A-Za-z0-9_-][A-Za-z0-9_.-]*$'))
  );

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (
    (select auth.uid()) = id
    and (avatar_path is null or avatar_path ~ ('^' || (select auth.uid())::text || '/[A-Za-z0-9_-][A-Za-z0-9_.-]*$'))
  );
