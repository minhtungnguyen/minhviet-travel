-- 0019_phase1a_access_hardening.sql
-- Phase 1A (audit nền tảng 2030, /mnt/project-files/audit-nen-tang-2030/,
-- backlog B-02, B-03, B-04). Narrows access only; adds nothing, deletes no
-- business data. Safe to re-run.
--
-- 1. Lead data (form_submissions, contact_click_events) is readable by every
--    staff role through `forms.submission.read`. Leads hold full name,
--    phone and email, so only roles that work leads keep it:
--    SUPER_ADMIN, ADMIN, MANAGER, SALES. VIEWER, MARKETING, BOOKING and
--    OPERATION lose it (marketing will get aggregate reports instead).
--    seeds/0003_rbac.sql is updated to match for fresh environments.
-- 2. ADMIN still holds `role.manage` on production because the DELETE in
--    policies/0007 was skipped there (database/production/
--    policies_0007_rbac_hardening_prod_variant.sql). Removing it makes
--    changing role definitions a SUPER_ADMIN-only action, as 0007 intended.
-- 3. Supabase security advisor (07/12/2026): helper functions callable by
--    `anon` through /rest/v1/rpc. Checked on production that no policy for
--    anon/public calls them and no anon-executable function wraps them, so
--    revoking anon EXECUTE does not change any public page.
--    `track_promo_banner` stays anon-executable on purpose (banner clicks,
--    policies/0015). Trigger functions do not need EXECUTE at run time.
-- 4. `rbac_is_end_user_request()` gets a fixed search_path (advisor 0011).
--
-- Rollback: re-insert the four role_permissions rows / ADMIN role.manage,
-- `grant execute ... to anon`, `alter function ... reset search_path`.

-- 1 + 2
delete from role_permissions rp
using roles r, permissions p
where rp.role_id = r.id
  and rp.permission_id = p.id
  and (
    (r.key in ('VIEWER', 'MARKETING', 'BOOKING', 'OPERATION') and p.key = 'forms.submission.read')
    or (r.key = 'ADMIN' and p.key = 'role.manage')
  );

-- 3
revoke execute on function auth_has_permission(text) from public, anon;
revoke execute on function auth_user_organization_ids() from public, anon;
revoke execute on function auth_user_website_ids() from public, anon;
revoke execute on function guard_user_profile_privileged_columns() from public, anon;
grant execute on function auth_has_permission(text) to authenticated;
grant execute on function auth_user_organization_ids() to authenticated;
grant execute on function auth_user_website_ids() to authenticated;

-- 4
alter function rbac_is_end_user_request() set search_path = public, pg_temp;
