-- Publicly readable menu images; only authenticated menu editors may upload or manage them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update
set public = true,
    file_size_limit = 8388608,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Menu images are publicly readable" on storage.objects;
create policy "Menu images are publicly readable"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'menu-images');

drop policy if exists "Menu editors can upload images" on storage.objects;
create policy "Menu editors can upload images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'menu-images' and public.has_admin_permission('menu', 'edit'));

drop policy if exists "Menu editors can update images" on storage.objects;
create policy "Menu editors can update images"
on storage.objects for update
to authenticated
using (bucket_id = 'menu-images' and public.has_admin_permission('menu', 'edit'))
with check (bucket_id = 'menu-images' and public.has_admin_permission('menu', 'edit'));

drop policy if exists "Menu editors can delete images" on storage.objects;
create policy "Menu editors can delete images"
on storage.objects for delete
to authenticated
using (bucket_id = 'menu-images' and public.has_admin_permission('menu', 'edit'));
