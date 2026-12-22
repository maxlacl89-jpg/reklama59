-- Keep the existing private bucket, signed URLs and publication read policy.
update storage.buckets
set allowed_mime_types = array['image/jpeg','image/webp','video/mp4','video/webm'],
    file_size_limit = 26214400
where id = 'directions';

drop policy if exists "Upload directions images as admin" on storage.objects;
drop policy if exists "Upload directions media as admin" on storage.objects;
create policy "Upload directions media as admin" on storage.objects for insert to authenticated
with check (
  bucket_id = 'directions' and public.cms_is_admin()
  and name ~ '^[0-9a-f-]{36}[.](jpg|webp|mp4|webm)$'
);
