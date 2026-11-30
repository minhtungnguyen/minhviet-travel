-- 0017_media_storage_policies.sql
-- Purpose: storage.objects RLS for the buckets in
-- database/migrations/0030_media_storage_buckets.sql, using the same
-- permissions as the media_assets table (policies/0002):
--   media.asset.upload  upload, replace and delete files
--   media.asset.read    read private files (signed URLs)
-- Public files need no SELECT policy to be viewed: a public bucket serves
-- them by URL. Staff with media.asset.read can also list them.

create policy "media_staff_read" on storage.objects
  for select to authenticated
  using (
    bucket_id in ('media-public', 'media-private')
    and (auth_has_permission('media.asset.read') or auth_has_permission('media.asset.upload'))
  );

create policy "media_staff_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('media-public', 'media-private')
    and auth_has_permission('media.asset.upload')
  );

create policy "media_staff_update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('media-public', 'media-private')
    and auth_has_permission('media.asset.upload')
  )
  with check (
    bucket_id in ('media-public', 'media-private')
    and auth_has_permission('media.asset.upload')
  );

create policy "media_staff_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('media-public', 'media-private')
    and auth_has_permission('media.asset.upload')
  );
