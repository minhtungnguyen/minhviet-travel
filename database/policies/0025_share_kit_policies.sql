-- 0025_share_kit_policies.sql
-- Purpose: RLS for database/migrations/0040_share_kit.sql (Admin → Chia sẻ MXH).
-- Permissions (seeded in database/seeds/0040_share_kit.sql):
--   share_kit.create   soạn bài, gửi duyệt, đánh dấu đã đăng (xem toàn bộ lịch sử)
--   share_kit.approve  duyệt / trả lại bài (không tự duyệt bài mình, trừ SUPER_ADMIN)
-- Status rules live in the trigger share_kit_posts_guard (migration 0040).
-- No anon access at all; no DELETE policy (history is kept, use 'archived').
--
-- Rollback:
--   drop policy if exists "share_kit_read" on share_kit_posts;
--   drop policy if exists "share_kit_insert" on share_kit_posts;
--   drop policy if exists "share_kit_update" on share_kit_posts;

alter table share_kit_posts enable row level security;
revoke all on share_kit_posts from anon;

create policy "share_kit_read" on share_kit_posts
  for select to authenticated
  using (
    (auth_has_permission('share_kit.create') or auth_has_permission('share_kit.approve'))
    and website_id in (select auth_user_website_ids())
  );

create policy "share_kit_insert" on share_kit_posts
  for insert to authenticated
  with check (
    auth_has_permission('share_kit.create')
    and website_id in (select auth_user_website_ids())
  );

-- Writers edit/submit/mark shared their team's posts; approvers approve.
-- The trigger decides which status change each of them may make.
create policy "share_kit_update" on share_kit_posts
  for update to authenticated
  using (
    (auth_has_permission('share_kit.create') or auth_has_permission('share_kit.approve'))
    and website_id in (select auth_user_website_ids())
  )
  with check (
    (auth_has_permission('share_kit.create') or auth_has_permission('share_kit.approve'))
    and website_id in (select auth_user_website_ids())
  );
