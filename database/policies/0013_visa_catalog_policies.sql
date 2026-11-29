-- 0013_visa_catalog_policies.sql
-- Purpose: RLS for database/migrations/0025_visa_catalog.sql.
-- Numbered 0013: 0007 to 0012 are taken on other branches (RBAC fix,
-- Content Hub, showroom, CMS sprints).
--
-- Reuses existing CMS permissions, so no new RBAC seed is needed:
--   cms.page.read    staff can see hidden and archived entries in the admin
--   cms.page.update  staff can add, edit, hide and reorder entries
-- Entries are never hard-deleted from the admin: they are hidden
-- (INACTIVE) or archived (ARCHIVED) through UPDATE.

alter table visa_catalog_entries enable row level security;

create policy "public_read_active_visa_catalog_entries" on visa_catalog_entries
  for select to anon, authenticated
  using (status = 'ACTIVE');

create policy "staff_read_all_visa_catalog_entries" on visa_catalog_entries
  for select to authenticated
  using (auth_has_permission('cms.page.read') or auth_has_permission('cms.page.update'));

create policy "staff_insert_visa_catalog_entries" on visa_catalog_entries
  for insert to authenticated
  with check (auth_has_permission('cms.page.update'));

create policy "staff_update_visa_catalog_entries" on visa_catalog_entries
  for update to authenticated
  using (auth_has_permission('cms.page.update'))
  with check (auth_has_permission('cms.page.update'));
-- No DELETE policy on purpose.
