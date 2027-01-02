-- Manual payment tracking for kitchen orders.
-- Existing orders remain unpaid until staff record a payment; no historic payment is assumed.
alter table public.kitchen_orders
  add column if not exists payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid','partial','paid','refunded')),
  add column if not exists amount_paid numeric(12,2) not null default 0
    check (amount_paid >= 0),
  add column if not exists refunded_amount numeric(12,2) not null default 0
    check (refunded_amount >= 0),
  add column if not exists payment_method text
    check (payment_method is null or payment_method in ('cash','card','bank_transfer','online','other')),
  add column if not exists payment_reference text,
  add column if not exists paid_at timestamptz;

comment on column public.kitchen_orders.payment_status is
  'Manually recorded payment state. Existing orders default to unpaid until verified by staff.';
comment on column public.kitchen_orders.amount_paid is
  'Total amount received for this order, in NGN.';
comment on column public.kitchen_orders.refunded_amount is
  'Total amount refunded to the customer, in NGN.';
