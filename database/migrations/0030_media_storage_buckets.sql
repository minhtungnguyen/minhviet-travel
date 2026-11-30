-- 0030_media_storage_buckets.sql
-- Purpose: create the two Supabase Storage buckets the Admin uploads use
-- (components/admin/content-editor/media-picker.tsx,
-- components/admin/media-upload-form.tsx, app/admin/media/page.tsx).
-- Layout follows docs/backend/sprint-1b2-implementation-report.md §A.7:
-- one bucket per media_visibility value.
--   media-public   public bucket: files are served by public URL
--   media-private  private bucket: read only through signed URLs
-- These buckets were created by hand on the old dev project and never
-- written down, so production had none ("Bucket not found" on upload).
-- 25 MB cap per file; the Admin forms enforce their own lower limits.
-- Safe to re-run.

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('media-public', 'media-public', true, 26214400),
  ('media-private', 'media-private', false, 26214400)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit;
