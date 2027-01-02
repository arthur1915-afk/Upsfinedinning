-- UP'S Fine Dining loyalty programme.
create extension if not exists pgcrypto;

create table if not exists public.up_loyalty_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text,
  phone text,
  points_balance integer not null default 0 check (points_balance >= 0),
  lifetime_points integer not null default 0 check (lifetime_points >= 0),
  member_status text not null default 'active' check (member_status in ('active','suspended')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists up_loyalty_members_email_unique on public.up_loyalty_members (lower(email)) where email is not null and email <> '';
create unique index if not exists up_loyalty_members_phone_unique on public.up_loyalty_members (phone) where phone is not null and phone <> '';

create table if not exists public.up_loyalty_rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  points_cost integer not null check (points_cost > 0),
  reward_type text not null default 'discount' check (reward_type in ('discount','free_item','experience')),
  reward_value numeric(12,2) not null default 0 check (reward_value >= 0),
  is_active boolean not null default true,
  stock_limit integer check (stock_limit is null or stock_limit >= 0),
  redeemed_count integer not null default 0 check (redeemed_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.up_loyalty_transactions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.up_loyalty_members(id) on delete cascade,
  reward_id uuid references public.up_loyalty_rewards(id) on delete set null,
  transaction_type text not null check (transaction_type in ('earn','adjustment','redeem','reversal')),
  points_change integer not null check (points_change <> 0),
  description text not null default '',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists up_loyalty_transactions_member_created_idx on public.up_loyalty_transactions(member_id, created_at desc);

alter table public.up_loyalty_members enable row level security;
alter table public.up_loyalty_rewards enable row level security;
alter table public.up_loyalty_transactions enable row level security;

drop policy if exists "Loyalty staff manage members" on public.up_loyalty_members;
create policy "Loyalty staff manage members" on public.up_loyalty_members for all to authenticated
using (public.has_admin_permission('loyalty','view') or public.has_admin_permission('loyalty','edit'))
with check (public.has_admin_permission('loyalty','edit'));

drop policy if exists "Loyalty staff manage rewards" on public.up_loyalty_rewards;
create policy "Loyalty staff manage rewards" on public.up_loyalty_rewards for all to authenticated
using (public.has_admin_permission('loyalty','view') or public.has_admin_permission('loyalty','edit'))
with check (public.has_admin_permission('loyalty','edit'));

drop policy if exists "Loyalty staff manage transactions" on public.up_loyalty_transactions;
create policy "Loyalty staff manage transactions" on public.up_loyalty_transactions for all to authenticated
using (public.has_admin_permission('loyalty','view') or public.has_admin_permission('loyalty','edit'))
with check (public.has_admin_permission('loyalty','edit'));

grant select, insert, update, delete on public.up_loyalty_members to authenticated;
grant select, insert, update, delete on public.up_loyalty_rewards to authenticated;
grant select, insert, update, delete on public.up_loyalty_transactions to authenticated;

create or replace function public.up_loyalty_adjust_points(p_member_id uuid, p_points integer, p_description text default '')
returns public.up_loyalty_members
language plpgsql
security definer
set search_path = public
as $$
declare v_member public.up_loyalty_members;
begin
  if not public.has_admin_permission('loyalty','edit') then
    raise exception 'You do not have permission to adjust loyalty points.';
  end if;
  if p_points = 0 then raise exception 'Points adjustment cannot be zero.'; end if;
  update public.up_loyalty_members
    set points_balance = points_balance + p_points,
        lifetime_points = lifetime_points + greatest(p_points, 0),
        updated_at = now()
    where id = p_member_id and member_status = 'active'
      and points_balance + p_points >= 0
    returning * into v_member;
  if not found then raise exception 'Member not found, inactive, or insufficient points.'; end if;
  insert into public.up_loyalty_transactions(member_id, transaction_type, points_change, description, created_by)
  values (p_member_id, case when p_points > 0 then 'earn' else 'adjustment' end, p_points, coalesce(nullif(trim(p_description),''),'Manual points adjustment'), auth.uid());
  return v_member;
end;
$$;

create or replace function public.up_loyalty_redeem_reward(p_member_id uuid, p_reward_id uuid)
returns public.up_loyalty_members
language plpgsql
security definer
set search_path = public
as $$
declare v_member public.up_loyalty_members;
declare v_reward public.up_loyalty_rewards;
begin
  if not public.has_admin_permission('loyalty','edit') then
    raise exception 'You do not have permission to redeem rewards.';
  end if;
  select * into v_reward from public.up_loyalty_rewards where id = p_reward_id and is_active = true for update;
  if not found then raise exception 'Reward is unavailable.'; end if;
  if v_reward.stock_limit is not null and v_reward.redeemed_count >= v_reward.stock_limit then
    raise exception 'This reward has no stock remaining.';
  end if;
  update public.up_loyalty_members
    set points_balance = points_balance - v_reward.points_cost, updated_at = now()
    where id = p_member_id and member_status = 'active' and points_balance >= v_reward.points_cost
    returning * into v_member;
  if not found then raise exception 'Member is inactive or does not have enough points.'; end if;
  update public.up_loyalty_rewards set redeemed_count = redeemed_count + 1, updated_at = now() where id = p_reward_id;
  insert into public.up_loyalty_transactions(member_id, reward_id, transaction_type, points_change, description, created_by)
  values (p_member_id, p_reward_id, 'redeem', -v_reward.points_cost, 'Redeemed: ' || v_reward.name, auth.uid());
  return v_member;
end;
$$;
revoke all on function public.up_loyalty_adjust_points(uuid,integer,text) from public;
revoke all on function public.up_loyalty_redeem_reward(uuid,uuid) from public;
grant execute on function public.up_loyalty_adjust_points(uuid,integer,text) to authenticated;
grant execute on function public.up_loyalty_redeem_reward(uuid,uuid) to authenticated;
