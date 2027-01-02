-- Allow the restaurant's read-only kitchen display to see incoming tickets.
-- kitchen_orders contains only item lines, subtotal, status and timestamps;
-- it does not contain customer names, phone numbers or delivery addresses.

create table if not exists public.kitchen_orders (
  id uuid primary key default gen_random_uuid(),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) > 0),
  subtotal numeric(12,2) not null check (subtotal >= 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'preparing', 'ready', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.kitchen_orders enable row level security;

grant insert, select on public.kitchen_orders to anon, authenticated;

drop policy if exists "Customers can submit kitchen orders" on public.kitchen_orders;
create policy "Customers can submit kitchen orders"
  on public.kitchen_orders for insert to anon, authenticated
  with check (true);

drop policy if exists "Kitchen display can read order tickets" on public.kitchen_orders;
create policy "Kitchen display can read order tickets"
  on public.kitchen_orders for select to anon, authenticated
  using (true);

create index if not exists kitchen_orders_created_at_idx
  on public.kitchen_orders (created_at desc);

notify pgrst, 'reload schema';
