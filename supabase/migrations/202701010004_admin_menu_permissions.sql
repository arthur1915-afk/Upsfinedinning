-- Enable authenticated UP'S administrators to manage menu catalogue records.
-- Public visitors retain read-only access to available items and active categories.
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;

drop policy if exists "Admins manage menu categories" on public.menu_categories;
create policy "Admins manage menu categories" on public.menu_categories
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

drop policy if exists "Admins manage menu items" on public.menu_items;
create policy "Admins manage menu items" on public.menu_items
  for all to authenticated
  using (public.is_admin_user())
  with check (public.is_admin_user());

grant select on public.menu_categories, public.menu_items to anon, authenticated;
grant insert, update, delete on public.menu_categories, public.menu_items to authenticated;
