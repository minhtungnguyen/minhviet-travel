-- 0018_page_comments_policies.sql
-- Purpose: RLS for database/migrations/0032_page_comments.sql.
-- Permissions (seeded in database/seeds/0029_page_comments.sql):
--   comment.read      see the moderation queue, including the private email
--   comment.moderate  approve, hide, mark spam, reply, tick "đã tham gia tour"
--
-- Visitors never write through the public API: the site's server action
-- validates, rate-limits and then inserts with the service role (same
-- pattern as form_submissions). So there is no anon INSERT policy.

alter table page_comments enable row level security;

create policy "public_read_approved_comments" on page_comments
  for select to anon
  using (status = 'APPROVED' and deleted_at is null);
-- Signed-in accounts are staff; they read through their permission only,
-- so an account without comment.read never sees a private email.
create policy "staff_read_all_comments" on page_comments
  for select to authenticated using (auth_has_permission('comment.read'));
create policy "staff_insert_replies" on page_comments
  for insert to authenticated
  with check (auth_has_permission('comment.moderate') and is_staff_reply);
create policy "staff_update_comments" on page_comments
  for update to authenticated
  using (auth_has_permission('comment.moderate'))
  with check (auth_has_permission('comment.moderate'));
-- No DELETE policy: posts are soft-deleted (deleted_at).

-- The public only ever gets these columns. Email, booking note, IP hash,
-- user agent and moderator stay private even for approved rows.
revoke select on page_comments from anon;
grant select (
  id, website_id, page_path, kind, parent_id, author_name, body, status,
  is_staff_reply, verified_booking, created_at, deleted_at
) on page_comments to anon;
