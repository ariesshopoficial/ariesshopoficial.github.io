-- ARIES SHOP: almacenamiento de imágenes de juegos.
-- Ejecutar una sola vez en Supabase > SQL Editor.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('game-images', 'game-images', true, 5242880, array['image/png','image/jpeg','image/webp','image/avif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/png','image/jpeg','image/webp','image/avif'];

drop policy if exists "Public can view game images" on storage.objects;
create policy "Public can view game images"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'game-images');

drop policy if exists "Admins can upload game images" on storage.objects;
create policy "Admins can upload game images"
on storage.objects for insert
to authenticated
with check (bucket_id = 'game-images' and public.is_admin());

drop policy if exists "Admins can update game images" on storage.objects;
create policy "Admins can update game images"
on storage.objects for update
to authenticated
using (bucket_id = 'game-images' and public.is_admin())
with check (bucket_id = 'game-images' and public.is_admin());

drop policy if exists "Admins can delete game images" on storage.objects;
create policy "Admins can delete game images"
on storage.objects for delete
to authenticated
using (bucket_id = 'game-images' and public.is_admin());
