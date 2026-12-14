-- 0033_ai_import_items_events_policies.sql
-- Purpose: RLS for database/migrations/0051_ai_import_items_events.sql (AI Import R2).
-- Same model as policies/0029 (ai_import_jobs):
--   read          ai_import.run or ai_import.approve, own websites only
--   items write   ai_import.approve (status rules + self-approve block live in
--                 the trigger ai_import_items_guard)
--   events write  insert only (append-only trigger); the server worker uses the
--                 service role for AI read / cost rows
-- No anon access. No DELETE / UPDATE on events, no DELETE on items (history is kept).
--
-- Rollback:
--   drop policy if exists "ai_import_items_read" on ai_import_items;
--   drop policy if exists "ai_import_items_insert" on ai_import_items;
--   drop policy if exists "ai_import_items_update" on ai_import_items;
--   drop policy if exists "ai_import_events_read" on ai_import_events;
--   drop policy if exists "ai_import_events_insert" on ai_import_events;

alter table ai_import_items enable row level security;
alter table ai_import_events enable row level security;
revoke all on ai_import_items from anon;
revoke all on ai_import_events from anon;
revoke delete, truncate on ai_import_items from authenticated;
revoke update, delete, truncate on ai_import_events from authenticated;

drop policy if exists "ai_import_items_read" on ai_import_items;
create policy "ai_import_items_read" on ai_import_items
  for select to authenticated
  using (
    (auth_has_permission('ai_import.run') or auth_has_permission('ai_import.approve'))
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_import_items_insert" on ai_import_items;
create policy "ai_import_items_insert" on ai_import_items
  for insert to authenticated
  with check (
    auth_has_permission('ai_import.approve')
    and website_id in (select auth_user_website_ids())
  );

drop policy if exists "ai_import_items_update" on ai_import_items;
create policy "ai_import_items_update" on ai_import_items
  for update to authenticated
  using (auth_has_permission('ai_import.approve') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('ai_import.approve') and website_id in (select auth_user_website_ids()));

-- Events inherit the website rule of their job (the sub-select runs under ai_import_jobs RLS).
drop policy if exists "ai_import_events_read" on ai_import_events;
create policy "ai_import_events_read" on ai_import_events
  for select to authenticated
  using (
    (auth_has_permission('ai_import.run') or auth_has_permission('ai_import.approve'))
    and job_id in (select id from ai_import_jobs)
  );

drop policy if exists "ai_import_events_insert" on ai_import_events;
create policy "ai_import_events_insert" on ai_import_events
  for insert to authenticated
  with check (
    (auth_has_permission('ai_import.run') or auth_has_permission('ai_import.approve'))
    and job_id in (select id from ai_import_jobs)
  );
