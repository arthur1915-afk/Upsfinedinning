-- UP's Fine Dinning: secure loyalty backend foundation
-- Safe to apply after 202612290001_initial_restaurant_schema.sql.
-- The programme settings are intentionally inactive until the restaurant confirms
-- the earning and redemption economics.

create extension if not exists pgcrypto;

-- Link authenticated customers to their loyalty account and orders.
alter table public.loyalty_accounts
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists member_number text,
  add column if not exists lifetime_points integer not null default 0,
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active','suspended','closed')),
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists loyalty_accounts_user_id_uidx
  on public.loyalty_accounts(user_id) where user_id is not null;
create unique index if not exists loyalty_accounts_member_number_uidx
  on public.loyalty_accounts(member_number) where member_number is not null;

alter table public.orders
  add column if not exists customer_id uuid references auth.users(id) on delete set null;
create index if not exists orders_customer_id_idx on public.orders(customer_id, created_at desc);

-- Staff access is explicit and separate from customer accounts.
create table if not exists public.loyalty_staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  staff_role text not null check (staff_role in ('manager','staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Programme economics are configurable. Defaults are proposals, not active rules.
create table if not exists public.loyalty_program_settings (
  id boolean primary key default true check (id),
  is_active boolean not null default false,
  earn_spend_kobo integer not null default 10000 check (earn_spend_kobo > 0),
  earn_points integer not null default 1 check (earn_points > 0),
  redeem_points integer not null default 100 check (redeem_points > 0),
  redeem_value_kobo integer not null default 100000 check (redeem_value_kobo > 0),
  minimum_redeem_points integer not null default 500 check (minimum_redeem_points > 0),
  inactivity_expiry_months integer check (inactivity_expiry_months is null or inactivity_expiry_months > 0),
  updated_at timestamptz not null default now()
);
insert into public.loyalty_program_settings(id) values (true)
on conflict (id) do nothing;

-- Expand the existing ledger without deleting historical records.
alter table public.loyalty_transactions
  add column if not exists transaction_type text not null default 'legacy'
    check (transaction_type in ('legacy','purchase','redemption','refund','manual_adjustment','expiry','referral','birthday')),
  add column if not exists idempotency_key text,
  add column if not exists created_by uuid references auth.users(id) on delete set null,
  add column if not exists metadata jsonb not null default '{}'::jsonb;
create unique index if not exists loyalty_transactions_idempotency_uidx
  on public.loyalty_transactions(idempotency_key) where idempotency_key is not null;

create table if not exists public.loyalty_rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  points_cost integer not null check (points_cost > 0),
  reward_value_kobo integer check (reward_value_kobo is null or reward_value_kobo >= 0),
  image_url text,
  is_active boolean not null default true,
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.loyalty_redemptions (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.loyalty_accounts(id),
  reward_id uuid not null references public.loyalty_rewards(id),
  points_spent integer not null check (points_spent > 0),
  status text not null default 'pending' check (status in ('pending','approved','fulfilled','rejected','cancelled')),
  redemption_code text not null unique default upper(encode(gen_random_bytes(5),'hex')),
  requested_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  fulfilled_at timestamptz,
  notes text
);
create index if not exists loyalty_redemptions_account_idx
  on public.loyalty_redemptions(account_id, requested_at desc);
create index if not exists loyalty_redemptions_status_idx
  on public.loyalty_redemptions(status, requested_at);

-- Security-definer helper checks active staff membership without exposing the staff table.
create or replace function public.is_loyalty_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.loyalty_staff
    where user_id = auth.uid() and is_active = true
  );
$$;

-- Customers can read only their own account, ledger and redemption history.
alter table public.loyalty_staff enable row level security;
alter table public.loyalty_program_settings enable row level security;
alter table public.loyalty_rewards enable row level security;
alter table public.loyalty_redemptions enable row level security;

drop policy if exists "Customers read own loyalty account" on public.loyalty_accounts;
create policy "Customers read own loyalty account" on public.loyalty_accounts
  for select to authenticated
  using (user_id = auth.uid() or public.is_loyalty_staff());

drop policy if exists "Customers read own loyalty ledger" on public.loyalty_transactions;
create policy "Customers read own loyalty ledger" on public.loyalty_transactions
  for select to authenticated
  using (
    exists (select 1 from public.loyalty_accounts a
      where a.id = account_id and a.user_id = auth.uid())
    or public.is_loyalty_staff()
  );

drop policy if exists "Customers read active rewards" on public.loyalty_rewards;
create policy "Customers read active rewards" on public.loyalty_rewards
  for select to authenticated
  using ((is_active = true and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())) or public.is_loyalty_staff());

drop policy if exists "Customers read own redemptions" on public.loyalty_redemptions;
create policy "Customers read own redemptions" on public.loyalty_redemptions
  for select to authenticated
  using (
    exists (select 1 from public.loyalty_accounts a
      where a.id = account_id and a.user_id = auth.uid())
    or public.is_loyalty_staff()
  );

drop policy if exists "Staff manage loyalty accounts" on public.loyalty_accounts;
create policy "Staff manage loyalty accounts" on public.loyalty_accounts
  for all to authenticated
  using (public.is_loyalty_staff())
  with check (public.is_loyalty_staff());

drop policy if exists "Staff manage loyalty ledger" on public.loyalty_transactions;
create policy "Staff manage loyalty ledger" on public.loyalty_transactions
  for all to authenticated
  using (public.is_loyalty_staff())
  with check (public.is_loyalty_staff());

drop policy if exists "Staff manage loyalty rewards" on public.loyalty_rewards;
create policy "Staff manage loyalty rewards" on public.loyalty_rewards
  for all to authenticated
  using (public.is_loyalty_staff())
  with check (public.is_loyalty_staff());

drop policy if exists "Staff manage loyalty redemptions" on public.loyalty_redemptions;
create policy "Staff manage loyalty redemptions" on public.loyalty_redemptions
  for all to authenticated
  using (public.is_loyalty_staff())
  with check (public.is_loyalty_staff());

drop policy if exists "Staff manage loyalty staff" on public.loyalty_staff;
create policy "Staff manage loyalty staff" on public.loyalty_staff
  for all to authenticated
  using (public.is_loyalty_staff())
  with check (public.is_loyalty_staff());

drop policy if exists "Authenticated users read loyalty settings" on public.loyalty_program_settings;
create policy "Authenticated users read loyalty settings" on public.loyalty_program_settings
  for select to authenticated using (true);
drop policy if exists "Staff update loyalty settings" on public.loyalty_program_settings;
create policy "Staff update loyalty settings" on public.loyalty_program_settings
  for update to authenticated using (public.is_loyalty_staff())
  with check (public.is_loyalty_staff());

-- No direct INSERT/UPDATE/DELETE grants are created for customers. Mutations
-- will be exposed through validated server-side routes/RPCs in the next phase.
revoke all on public.loyalty_staff from anon, authenticated;
revoke all on public.loyalty_program_settings from anon, authenticated;
grant select on public.loyalty_program_settings to authenticated;
revoke insert, update, delete on public.loyalty_accounts from anon, authenticated;
revoke insert, update, delete on public.loyalty_transactions from anon, authenticated;
revoke insert, update, delete on public.loyalty_rewards from anon, authenticated;
revoke insert, update, delete on public.loyalty_redemptions from anon, authenticated;

comment on table public.loyalty_transactions is
  'Append-only points ledger. Every earned, redeemed, expired or manually adjusted point movement is recorded here.';
comment on table public.loyalty_program_settings is
  'Configurable loyalty economics. is_active remains false until approved by restaurant management.';
