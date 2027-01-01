-- Staff access is granted only by an existing super administrator.
-- The first super administrator must be provisioned manually by the project owner
-- in Supabase SQL Editor after creating their Auth user.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  role text not null check (role in ('super_admin','staff')),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;

create or replace function public.is_admin_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid() and is_active = true
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = auth.uid() and role = 'super_admin' and is_active = true
  );
$$;

drop policy if exists "Admins can read admin users" on public.admin_users;
create policy "Admins can read admin users" on public.admin_users
  for select to authenticated using (public.is_admin_user());

drop policy if exists "Super admins manage admin users" on public.admin_users;
create policy "Super admins manage admin users" on public.admin_users
  for all to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

revoke all on public.admin_users from anon, authenticated;
grant select, insert, update, delete on public.admin_users to authenticated;

-- Staff may be given access only by an existing super admin. No public
-- registration or self-promotion path is provided.
comment on table public.admin_users is
  'Restaurant staff access list. Only active super_admin users may grant, change or revoke staff access.';


-- Treat both super administrators and authorised staff as staff for the
-- existing loyalty-management policies.
create or replace function public.is_loyalty_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin_user()
    or exists (
      select 1 from public.loyalty_staff
      where user_id = auth.uid() and is_active = true
    );
$$;
