-- Orders submitted from the public menu are stored for the restaurant kitchen.
create table if not exists public.kitchen_orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.kitchen_orders enable row level security;

grant insert on public.kitchen_orders to anon, authenticated;
grant select, update on public.kitchen_orders to authenticated;

drop policy if exists "Customers can submit kitchen orders" on public.kitchen_orders;
create policy "Customers can submit kitchen orders"
  on public.kitchen_orders for insert to anon, authenticated
  with check (true);

drop policy if exists "Admins can view kitchen orders" on public.kitchen_orders;
create policy "Admins can view kitchen orders"
  on public.kitchen_orders for select to authenticated
  using (public.is_admin_user());

drop policy if exists "Admins can update kitchen orders" on public.kitchen_orders;
create policy "Admins can update kitchen orders"
  on public.kitchen_orders for update to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

create index if not exists kitchen_orders_created_at_idx
  on public.kitchen_orders (created_at desc);
create index if not exists kitchen_orders_status_idx
  on public.kitchen_orders (status);
