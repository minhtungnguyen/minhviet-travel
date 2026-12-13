-- 0029_ai_import_policies.sql
-- Purpose: RLS for database/migrations/0046_ai_import_jobs.sql (Admin → Nhập bằng AI).
-- Permissions (seeded in database/seeds/0046_ai_import.sql):
--   ai_import.run      tải file lên cho AI đọc, xem kết quả, chạy lại việc của mình khi lỗi
--   ai_import.approve  đối chiếu với file gốc, sửa, từ chối, nhập thành tour NHÁP
-- Status rules live in the trigger ai_import_jobs_guard (migration 0046).
-- The server worker uses the service role (bypasses RLS) to write AI results.
-- No anon access; no DELETE policy (history and cost are kept).
--
-- Rollback:
--   drop policy if exists "ai_import_read" on ai_import_jobs;
--   drop policy if exists "ai_import_insert" on ai_import_jobs;
--   drop policy if exists "ai_import_update" on ai_import_jobs;

alter table ai_import_jobs enable row level security;
revoke all on ai_import_jobs from anon;

drop policy if exists "ai_import_read" on ai_import_jobs;
create policy "ai_import_read" on ai_import_jobs
  for select to authenticated
  using (
    (auth_has_permission('ai_import.run') or auth_has_permission('ai_import.approve'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_import_insert" on ai_import_jobs;
create policy "ai_import_insert" on ai_import_jobs
  for insert to authenticated
  with check (
    auth_has_permission('ai_import.run')
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_import_update" on ai_import_jobs;
create policy "ai_import_update" on ai_import_jobs
  for update to authenticated
  using (
    (auth_has_permission('ai_import.run') or auth_has_permission('ai_import.approve'))
    and website_id in (select auth_user_website_ids())
  )
  with check (
    (auth_has_permission('ai_import.run') or auth_has_permission('ai_import.approve'))
    and website_id in (select auth_user_website_ids())
  );
