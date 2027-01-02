-- Restaurant settings for UP's Fine Dining.
create table if not exists public.restaurant_settings (
  id text primary key check (id = 'main'),
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.restaurant_settings enable row level security;

drop policy if exists "Super admins can read restaurant settings" on public.restaurant_settings;
create policy "Super admins can read restaurant settings"
  on public.restaurant_settings for select to authenticated
  using (
    exists (
      select 1 from public.admin_users au
      where au.user_id = auth.uid()
        and au.role = 'super_admin'
        and au.is_active = true
    )
  );

drop policy if exists "Super admins can insert restaurant settings" on public.restaurant_settings;
create policy "Super admins can insert restaurant settings"
  on public.restaurant_settings for insert to authenticated
  with check (
    exists (
      select 1 from public.admin_users au
      where au.user_id = auth.uid()
        and au.role = 'super_admin'
        and au.is_active = true
    )
  );

drop policy if exists "Super admins can update restaurant settings" on public.restaurant_settings;
create policy "Super admins can update restaurant settings"
  on public.restaurant_settings for update to authenticated
  using (
    exists (
      select 1 from public.admin_users au
      where au.user_id = auth.uid()
        and au.role = 'super_admin'
        and au.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.admin_users au
      where au.user_id = auth.uid()
        and au.role = 'super_admin'
        and au.is_active = true
    )
  );

grant select, insert, update on public.restaurant_settings to authenticated;
