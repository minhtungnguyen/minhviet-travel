-- 0015_performance_hardening_wrap_auth_uid_in_rls.sql
--
-- RECONSTRUCTED, NOT YET VERIFIED AGAINST THE LIVE DATABASE.
-- Applied directly to mv-travel-os-dev in Sprint 1B.1 and never committed
-- (docs/backend/sprint-1b1-database-deployment-report.md §16: "7 RLS
-- policies compared column = auth.uid() directly ... rewritten as
-- column = (select auth.uid())"). The 7 policies below are the only ones
-- in database/policies/0001-0003 that call auth.uid() directly, which
-- matches the reported count. Replace with the verbatim SQL from
-- supabase_migrations.schema_migrations on mv-travel-os-dev once readable.
--
-- Semantics-preserving: (select auth.uid()) is evaluated once per query
-- instead of once per row (Supabase RLS performance guidance).

alter policy "self_read_profile" on user_profiles
  using (id = (select auth.uid()));

alter policy "self_update_profile" on user_profiles
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

alter policy "self_read_employee_profile" on employee_profiles
  using (user_profile_id = (select auth.uid()) or auth_has_permission('user.manage'));

alter policy "self_read_org_membership" on user_organization_memberships
  using (user_profile_id = (select auth.uid()) or auth_has_permission('user.manage'));

alter policy "self_read_website_access" on user_website_access
  using (user_profile_id = (select auth.uid()) or auth_has_permission('user.manage'));

alter policy "self_read_user_roles" on user_roles
  using (user_profile_id = (select auth.uid()) or auth_has_permission('user.manage'));

alter policy "self_read_role_scopes" on role_scopes
  using (
    exists (
      select 1 from user_roles ur
      where ur.id = role_scopes.user_role_id
        and ur.user_profile_id = (select auth.uid())
    )
    or auth_has_permission('user.manage')
  );
