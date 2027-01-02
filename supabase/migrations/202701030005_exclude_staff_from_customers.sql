-- Identify staff user IDs without exposing the staff tables to the browser.
create or replace function public.get_restaurant_staff_user_ids()
returns table(user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select a.user_id from public.admin_users a
  where a.is_active = true
  union
  select s.user_id from public.loyalty_staff s
  where s.is_active = true;
$$;

revoke all on function public.get_restaurant_staff_user_ids() from public, anon;
grant execute on function public.get_restaurant_staff_user_ids() to authenticated;
