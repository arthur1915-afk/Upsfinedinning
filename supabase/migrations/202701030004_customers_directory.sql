-- Customer directory read access for authorised UP'S administrators.
-- Customer profiles are assembled from existing orders, reservations and loyalty accounts.
-- This migration does not create duplicate customer records or alter customer data.

grant select on public.orders, public.reservations, public.loyalty_accounts to authenticated;

drop policy if exists "Admins view customer orders" on public.orders;
create policy "Admins view customer orders" on public.orders
  for select to authenticated
  using (public.has_admin_permission('customers','view') or public.has_admin_permission('customers','edit'));

drop policy if exists "Admins view customer reservations" on public.reservations;
create policy "Admins view customer reservations" on public.reservations
  for select to authenticated
  using (public.has_admin_permission('customers','view') or public.has_admin_permission('customers','edit'));

drop policy if exists "Admins view customer loyalty accounts" on public.loyalty_accounts;
create policy "Admins view customer loyalty accounts" on public.loyalty_accounts
  for select to authenticated
  using (public.has_admin_permission('customers','view') or public.has_admin_permission('customers','edit'));

create index if not exists orders_customer_contact_idx on public.orders (lower(coalesce(email,'')), phone);
create index if not exists reservations_customer_contact_idx on public.reservations (lower(coalesce(email,'')), phone);
