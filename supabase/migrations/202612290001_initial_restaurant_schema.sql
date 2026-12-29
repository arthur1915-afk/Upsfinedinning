-- UP's Fine Dinning: initial production data model
-- Apply this migration in the Supabase SQL Editor after reviewing the project settings.

create extension if not exists pgcrypto;

create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.menu_categories(id) on delete set null,
  name text not null,
  description text,
  price_kobo integer not null check (price_kobo >= 0),
  image_url text,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  phone text not null,
  email text,
  reservation_date date not null,
  reservation_time time not null,
  guest_count integer not null check (guest_count between 1 and 30),
  special_request text,
  status text not null default 'pending' check (status in ('pending','confirmed','declined','cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text,
  starts_at timestamptz,
  ends_at timestamptz,
  image_url text,
  booking_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  customer_name text not null,
  phone text not null,
  email text,
  fulfilment_type text not null check (fulfilment_type in ('pickup','delivery','dine_in')),
  delivery_address text,
  notes text,
  subtotal_kobo integer not null check (subtotal_kobo >= 0),
  delivery_fee_kobo integer not null default 0 check (delivery_fee_kobo >= 0),
  total_kobo integer not null check (total_kobo >= 0),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending','paid','failed','refunded')),
  order_status text not null default 'received' check (order_status in ('received','accepted','preparing','ready','completed','cancelled')),
  payment_reference text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  unit_price_kobo integer not null check (unit_price_kobo >= 0),
  quantity integer not null check (quantity between 1 and 100),
  line_total_kobo integer not null check (line_total_kobo >= 0)
);

create table if not exists public.loyalty_accounts (
  id uuid primary key default gen_random_uuid(),
  customer_email text unique,
  customer_phone text unique,
  customer_name text not null,
  points_balance integer not null default 0 check (points_balance >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.loyalty_accounts(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  points_change integer not null check (points_change <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists menu_items_category_idx on public.menu_items(category_id, sort_order);
create index if not exists reservations_date_idx on public.reservations(reservation_date, status);
create index if not exists orders_created_idx on public.orders(created_at desc);
create index if not exists events_published_idx on public.events(is_published, starts_at);
create index if not exists loyalty_transactions_account_idx on public.loyalty_transactions(account_id, created_at desc);

alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.reservations enable row level security;
alter table public.events enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.loyalty_accounts enable row level security;
alter table public.loyalty_transactions enable row level security;

drop policy if exists "Public can view active menu categories" on public.menu_categories;
create policy "Public can view active menu categories" on public.menu_categories for select using (is_active = true);

drop policy if exists "Public can view available menu items" on public.menu_items;
create policy "Public can view available menu items" on public.menu_items for select using (is_available = true);

drop policy if exists "Public can view published events" on public.events;
create policy "Public can view published events" on public.events for select using (is_published = true);

-- Orders, order items, reservations and loyalty records are intentionally not
-- exposed to anonymous clients. Add server-side API routes using the service
-- role only after validating inputs and recalculating prices from the database.
-- Never expose the service-role key in browser code.
