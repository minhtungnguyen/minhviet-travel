-- 0016_partners_policies.sql
-- Purpose: RLS for database/migrations/0028_partners.sql.
-- Permissions (seeded in database/seeds/0020_partners.sql):
--   cms.partner.read    see the partner list in Admin
--   cms.partner.manage  add, edit, reorder, switch off partners

alter table partners enable row level security;

create policy "public_read_active_partners" on partners
  for select to anon, authenticated
  using (is_active and deleted_at is null);
create policy "staff_read_all_partners" on partners
  for select to authenticated using (auth_has_permission('cms.partner.read'));
create policy "staff_insert_partners" on partners
  for insert to authenticated with check (auth_has_permission('cms.partner.manage'));
create policy "staff_update_partners" on partners
  for update to authenticated
  using (auth_has_permission('cms.partner.manage'))
  with check (auth_has_permission('cms.partner.manage'));
-- No DELETE policy: partners are soft-deleted (deleted_at).
