-- Fine-grained staff permissions for UP'S administration.
alter table public.admin_users
  add column if not exists permissions jsonb not null default '{}'::jsonb;

create or replace function public.has_admin_permission(section_key text, permission_key text default 'view')
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid()
      and a.is_active = true
      and (
        a.role = 'super_admin'
        or coalesce((a.permissions -> section_key ->> permission_key)::boolean, false)
      )
  );
$$;

-- Keep the broad helper for compatibility, but module-specific policies below
-- use has_admin_permission so staff cannot inherit unrestricted menu access.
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
      and (role = 'super_admin' or permissions <> '{}'::jsonb)
  );
$$;

drop policy if exists "Admins manage menu categories" on public.menu_categories;
create policy "Admins manage menu categories" on public.menu_categories
  for all to authenticated
  using (public.has_admin_permission('menu','edit'))
  with check (public.has_admin_permission('menu','edit'));

drop policy if exists "Admins manage menu items" on public.menu_items;
create policy "Admins manage menu items" on public.menu_items
  for all to authenticated
  using (public.has_admin_permission('menu','edit'))
  with check (public.has_admin_permission('menu','edit'));

-- Loyalty operations require an explicit loyalty permission for ordinary staff.
create or replace function public.is_loyalty_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_permission('loyalty','view')
    or public.has_admin_permission('loyalty','edit')
    or exists (
      select 1 from public.loyalty_staff
      where user_id = auth.uid() and is_active = true
    );
$$;

comment on column public.admin_users.permissions is
  'JSON permission map by section, for example {"orders":{"view":true,"edit":true}}. Super admins always have full access.';

-- Kitchen orders: viewing and changing status are separate permissions.
drop policy if exists "Admins can view kitchen orders" on public.kitchen_orders;
create policy "Admins can view kitchen orders"
  on public.kitchen_orders for select to authenticated
  using (public.has_admin_permission('orders','view') or public.has_admin_permission('orders','edit'));

drop policy if exists "Admins can update kitchen orders" on public.kitchen_orders;
create policy "Admins can update kitchen orders"
  on public.kitchen_orders for update to authenticated
  using (public.has_admin_permission('orders','edit'))
  with check (public.has_admin_permission('orders','edit'));

-- Staff can read only their own access record; only Super Admins can list all staff.
drop policy if exists "Admins can read admin users" on public.admin_users;
create policy "Users read own admin profile or super admins read all"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());
