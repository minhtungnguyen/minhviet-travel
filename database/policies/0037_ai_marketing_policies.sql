-- 0037_ai_marketing_policies.sql
-- Purpose: RLS for database/migrations/0056_ai_marketing.sql (AI Hub → Trợ lý truyền thông).
-- Permissions (seeded in database/seeds/0066_ai_marketing.sql):
--   ai_marketing.run     bấm "Soạn bằng AI", xem các lần chạy, nguồn và chủ đề
--   ai_marketing.manage  sửa danh sách nguồn được phép và chủ đề; chạy lại lần lỗi của người khác
-- Approving the drafts is NOT here: it stays with content.article.review /
-- publish (Tin tức) and share_kit.approve (Chia sẻ MXH).
-- The server worker uses the service role (bypasses RLS) to write AI output
-- and citations. No anon access. Jobs and citations have no DELETE policy
-- (history and cost are kept); sources and topics can be deleted by managers.
--
-- Rollback:
--   drop policy if exists "ai_marketing_sources_read" on ai_marketing_sources;
--   drop policy if exists "ai_marketing_sources_write" on ai_marketing_sources;
--   drop policy if exists "ai_marketing_topics_read" on ai_marketing_topics;
--   drop policy if exists "ai_marketing_topics_write" on ai_marketing_topics;
--   drop policy if exists "ai_marketing_jobs_read" on ai_marketing_jobs;
--   drop policy if exists "ai_marketing_jobs_insert" on ai_marketing_jobs;
--   drop policy if exists "ai_marketing_jobs_update" on ai_marketing_jobs;
--   drop policy if exists "ai_marketing_citations_read" on ai_marketing_citations;

alter table ai_marketing_sources enable row level security;
alter table ai_marketing_topics enable row level security;
alter table ai_marketing_jobs enable row level security;
alter table ai_marketing_citations enable row level security;
revoke all on ai_marketing_sources, ai_marketing_topics, ai_marketing_jobs, ai_marketing_citations from anon;
grant select, insert, update, delete on ai_marketing_sources, ai_marketing_topics to authenticated;
grant select, insert, update on ai_marketing_jobs to authenticated;
grant select on ai_marketing_citations to authenticated;

-- Sources
drop policy if exists "ai_marketing_sources_read" on ai_marketing_sources;
create policy "ai_marketing_sources_read" on ai_marketing_sources
  for select to authenticated
  using (
    (auth_has_permission('ai_marketing.run') or auth_has_permission('ai_marketing.manage'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_marketing_sources_write" on ai_marketing_sources;
create policy "ai_marketing_sources_write" on ai_marketing_sources
  for all to authenticated
  using (auth_has_permission('ai_marketing.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('ai_marketing.manage') and website_id in (select auth_user_website_ids()));

-- Topics
drop policy if exists "ai_marketing_topics_read" on ai_marketing_topics;
create policy "ai_marketing_topics_read" on ai_marketing_topics
  for select to authenticated
  using (
    (auth_has_permission('ai_marketing.run') or auth_has_permission('ai_marketing.manage'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_marketing_topics_write" on ai_marketing_topics;
create policy "ai_marketing_topics_write" on ai_marketing_topics
  for all to authenticated
  using (auth_has_permission('ai_marketing.manage') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('ai_marketing.manage') and website_id in (select auth_user_website_ids()));

-- Jobs (status rules in trigger ai_marketing_jobs_guard)
drop policy if exists "ai_marketing_jobs_read" on ai_marketing_jobs;
create policy "ai_marketing_jobs_read" on ai_marketing_jobs
  for select to authenticated
  using (
    (auth_has_permission('ai_marketing.run') or auth_has_permission('ai_marketing.manage'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_marketing_jobs_insert" on ai_marketing_jobs;
create policy "ai_marketing_jobs_insert" on ai_marketing_jobs
  for insert to authenticated
  with check (
    auth_has_permission('ai_marketing.run')
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_marketing_jobs_update" on ai_marketing_jobs;
create policy "ai_marketing_jobs_update" on ai_marketing_jobs
  for update to authenticated
  using (
    (auth_has_permission('ai_marketing.run') or auth_has_permission('ai_marketing.manage'))
    and website_id in (select auth_user_website_ids())
  )
  with check (
    (auth_has_permission('ai_marketing.run') or auth_has_permission('ai_marketing.manage'))
    and website_id in (select auth_user_website_ids())
  );

-- Citations: read only for staff; written by the server worker.
drop policy if exists "ai_marketing_citations_read" on ai_marketing_citations;
create policy "ai_marketing_citations_read" on ai_marketing_citations
  for select to authenticated
  using (
    (auth_has_permission('ai_marketing.run') or auth_has_permission('ai_marketing.manage')
     or auth_has_permission('content.article.review'))
    and website_id in (select auth_user_website_ids())
  );
