-- phase1a_access_hardening.test.sql
-- Test for policies/0019 + seeds/0003: only lead-working roles can read
-- leads, ADMIN has no role.manage, anon cannot call the RBAC helpers.
-- Throw-away local Postgres only (database/tests/run.sh).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

do $$
declare
  readers text[];
  n int;
begin
  select array_agg(r.key order by r.key) into readers
  from role_permissions rp
  join roles r on r.id = rp.role_id
  join permissions p on p.id = rp.permission_id
  where p.key = 'forms.submission.read';
  -- seeds/0031 adds CEO, OPS_MANAGER, SALES_MANAGER (all-records lead roles).
  if readers is distinct from array['ADMIN', 'CEO', 'MANAGER', 'OPS_MANAGER', 'SALES', 'SALES_MANAGER', 'SUPER_ADMIN'] then
    raise exception 'FAIL lead readers are %', readers;
  end if;

  select count(*) into n
  from role_permissions rp
  join roles r on r.id = rp.role_id
  join permissions p on p.id = rp.permission_id
  where r.key = 'ADMIN' and p.key = 'role.manage';
  if n <> 0 then raise exception 'FAIL ADMIN still holds role.manage'; end if;

  if has_function_privilege('anon', 'auth_has_permission(text)', 'execute')
     or has_function_privilege('anon', 'auth_user_organization_ids()', 'execute')
     or has_function_privilege('anon', 'auth_user_website_ids()', 'execute')
     or has_function_privilege('anon', 'guard_user_profile_privileged_columns()', 'execute') then
    raise exception 'FAIL anon can still execute an RBAC helper';
  end if;

  if not has_function_privilege('authenticated', 'auth_has_permission(text)', 'execute') then
    raise exception 'FAIL authenticated lost auth_has_permission';
  end if;

  if not has_function_privilege('anon', 'track_promo_banner(uuid, text)', 'execute') then
    raise exception 'FAIL anon lost track_promo_banner (banner click tracking)';
  end if;
end $$;

-- Public pages still read as anon (policies for anon must not call the
-- revoked helpers).
begin;
set local role anon;
select count(*) from websites;
select count(*) from content_articles;
select count(*) from group_tours;
select count(*) from faqs;
select count(*) from promo_banners;
rollback;

\echo 'phase1a_access_hardening: OK'
