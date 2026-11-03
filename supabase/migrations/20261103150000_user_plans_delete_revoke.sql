drop policy if exists "user_plans_delete_own" on public.user_plans;
revoke delete on public.user_plans from authenticated;
