-- rbac_privilege_escalation.test.sql
-- RLS/RBAC regression tests for policies/0007_rbac_privilege_escalation_hardening.sql.
-- Every statement under test runs as the `authenticated` Postgres role with
-- a JWT `sub`, exactly like a PostgREST call made with a user's access
-- token, i.e. the path that bypasses AccessControlService.
--
-- Run with database/tests/run.sh (throw-away local Postgres). Each
-- assertion is rolled back after it runs, so tests do not affect each other.

\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema if not exists tests;
create temp table test_results (label text, ok boolean, detail text);

-- Executes `sql` as an end user and returns the affected row count.
create or replace function tests.run_as(uid uuid, sql text)
returns bigint
language plpgsql
as $$
declare
  n bigint;
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('role', 'authenticated', true);
  execute sql;
  get diagnostics n = row_count;
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return n;
end;
$$;

-- Runs `sql` as an end user inside a subtransaction that is always rolled
-- back, so assertions do not leak state into each other. outcome = 'ok'
-- plus the affected row count, or 'error: <message>'.
create or replace function tests.attempt(uid uuid, sql text, out outcome text, out rows bigint)
language plpgsql
as $$
declare
  d text;
begin
  begin
    rows := tests.run_as(uid, sql);
    raise exception using message = 'tests.rollback', detail = rows::text;
  exception
    when others then
      if sqlstate = 'P0001' and sqlerrm = 'tests.rollback' then
        get stacked diagnostics d = pg_exception_detail;
        outcome := 'ok';
        rows := d::bigint;
      else
        outcome := 'error: ' || sqlstate || ' ' || sqlerrm;
        rows := 0;
      end if;
  end;
end;
$$;

create or replace function tests.denied(label text, uid uuid, sql text)
returns void
language plpgsql
as $$
declare
  r record;
begin
  select * into r from tests.attempt(uid, sql);
  insert into test_results values (
    label,
    r.outcome <> 'ok' or r.rows = 0,
    case when r.outcome = 'ok' then 'rows=' || r.rows else r.outcome end
  );
end;
$$;

create or replace function tests.allowed(label text, uid uuid, sql text, expected_rows bigint default 1)
returns void
language plpgsql
as $$
declare
  r record;
begin
  select * into r from tests.attempt(uid, sql);
  insert into test_results values (
    label,
    r.outcome = 'ok' and r.rows = expected_rows,
    case when r.outcome = 'ok' then 'rows=' || r.rows else r.outcome end
  );
end;
$$;

create or replace function tests.is(label text, uid uuid, expr text, expected boolean)
returns void
language plpgsql
as $$
declare
  v boolean;
begin
  begin
    perform set_config('request.jwt.claim.sub', uid::text, true);
    perform set_config('role', 'authenticated', true);
    execute 'select ' || expr into v;
    perform set_config('role', 'none', true);
    perform set_config('request.jwt.claim.sub', '', true);
  exception when others then
    insert into test_results values (label, false, 'error: ' || sqlstate || ' ' || sqlerrm);
    return;
  end;
  insert into test_results values (label, v is not distinct from expected, 'got ' || coalesce(v::text, 'null'));
end;
$$;

-- ---------------------------------------------------------------------------
-- Fixtures (inserted as the owner; no RLS, no end-user triggers)
-- ---------------------------------------------------------------------------
-- uuids: 0..01 sa, 02 sa2, 03 admin, 04 um (user.manage), 05 rm (role.manage),
--        06 mkt, 07 suspended mkt, 08 target, 09 soft-deleted mkt, 0a inactive-role holder

insert into auth.users (id) select ('00000000-0000-0000-0000-0000000000' || lpad(to_hex(i), 2, '0'))::uuid from generate_series(1, 10) i;

insert into user_profiles (id, display_name, account_status, deleted_at) values
  ('00000000-0000-0000-0000-000000000001', 'sa', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000002', 'sa2', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000003', 'admin', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000004', 'um', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000005', 'rm', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000006', 'mkt', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000007', 'suspended', 'SUSPENDED', null),
  ('00000000-0000-0000-0000-000000000008', 'target', 'ACTIVE', null),
  ('00000000-0000-0000-0000-000000000009', 'deleted', 'ACTIVE', now()),
  ('00000000-0000-0000-0000-00000000000a', 'inactive-role', 'ACTIVE', null);

insert into roles (key, name, is_system, status) values
  ('T_USER_MANAGER', 'user.manage + cms.page.read', false, 'ACTIVE'),
  ('T_ROLE_MANAGER', 'role.manage + cms.page.read', false, 'ACTIVE'),
  ('T_READER', 'cms.page.read only', false, 'ACTIVE'),
  ('T_EMPTY', 'no permissions, no holders', false, 'ACTIVE'),
  ('T_INACTIVE', 'cms.page.read, INACTIVE', false, 'INACTIVE');

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on
  (r.key = 'T_USER_MANAGER' and p.key in ('user.manage', 'cms.page.read'))
  or (r.key = 'T_ROLE_MANAGER' and p.key in ('role.manage', 'cms.page.read'))
  or (r.key in ('T_READER', 'T_INACTIVE') and p.key = 'cms.page.read');

insert into user_roles (user_profile_id, role_id)
select u.id::uuid, r.id from (values
  ('00000000-0000-0000-0000-000000000001', 'SUPER_ADMIN'),
  ('00000000-0000-0000-0000-000000000002', 'SUPER_ADMIN'),
  ('00000000-0000-0000-0000-000000000003', 'ADMIN'),
  ('00000000-0000-0000-0000-000000000004', 'T_USER_MANAGER'),
  ('00000000-0000-0000-0000-000000000005', 'T_ROLE_MANAGER'),
  ('00000000-0000-0000-0000-000000000006', 'MARKETING'),
  ('00000000-0000-0000-0000-000000000007', 'MARKETING'),
  ('00000000-0000-0000-0000-000000000009', 'MARKETING'),
  ('00000000-0000-0000-0000-00000000000a', 'T_INACTIVE')
) u(id, key) join roles r on r.key = u.key;

\set sa     '''00000000-0000-0000-0000-000000000001'''
\set sa2    '''00000000-0000-0000-0000-000000000002'''
\set admin  '''00000000-0000-0000-0000-000000000003'''
\set um     '''00000000-0000-0000-0000-000000000004'''
\set rm     '''00000000-0000-0000-0000-000000000005'''
\set mkt    '''00000000-0000-0000-0000-000000000006'''
\set susp   '''00000000-0000-0000-0000-000000000007'''
\set target '''00000000-0000-0000-0000-000000000008'''
\set del    '''00000000-0000-0000-0000-000000000009'''
\set inact  '''00000000-0000-0000-0000-00000000000a'''

\o /dev/null

-- ---------------------------------------------------------------------------
-- 1. user_roles: self-elevation and over-granting (R1, R2)
-- ---------------------------------------------------------------------------
select tests.denied('1.01 user.manage holder grants SUPER_ADMIN to self', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :um, :um, 'SUPER_ADMIN'));
select tests.denied('1.02 user.manage holder grants ADMIN to self', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :um, :um, 'ADMIN'));
select tests.denied('1.03 user.manage holder grants SUPER_ADMIN to another user', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :um, 'SUPER_ADMIN'));
select tests.denied('1.04 user.manage holder grants ADMIN (more permissions than own) to another user', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :um, 'ADMIN'));
select tests.allowed('1.05 user.manage holder grants a subset role to another user', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :um, 'T_READER'));
select tests.allowed('1.06 user.manage holder grants an equal role to another user', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :um, 'T_USER_MANAGER'));
select tests.denied('1.07 created_by cannot be spoofed', :um,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :sa, 'T_READER'));
select tests.denied('1.08 ADMIN grants SUPER_ADMIN to another user', :admin,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :admin, 'SUPER_ADMIN'));
select tests.allowed('1.09 ADMIN grants MARKETING to another user', :admin,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :admin, 'MARKETING'));
select tests.allowed('1.10 ADMIN grants ADMIN to another user', :admin,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :admin, 'ADMIN'));
select tests.denied('1.11 ADMIN grants a role with role.manage', :admin,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :admin, 'T_ROLE_MANAGER'));
select tests.allowed('1.12 SUPER_ADMIN grants SUPER_ADMIN to another user', :sa,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :sa, 'SUPER_ADMIN'));
select tests.denied('1.13 SUPER_ADMIN assigns a role to self', :sa,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :sa, :sa, 'MARKETING'));
select tests.denied('1.14 user.manage holder re-points own user_roles row to SUPER_ADMIN (UPDATE)', :um,
  format('update user_roles set role_id = (select id from roles where key = %L) where user_profile_id = %L', 'SUPER_ADMIN', :um));
select tests.denied('1.15 ADMIN re-points another user''s row to SUPER_ADMIN (UPDATE)', :admin,
  format('update user_roles set role_id = (select id from roles where key = %L) where user_profile_id = %L', 'SUPER_ADMIN', :mkt));
select tests.denied('1.16 suspended user cannot grant anything', :susp,
  format('insert into user_roles (user_profile_id, role_id, created_by) select %L, id, %L from roles where key = %L', :target, :susp, 'T_EMPTY'));

-- Revocation
select tests.denied('1.20 ADMIN revokes SUPER_ADMIN from a SUPER_ADMIN', :admin,
  format('delete from user_roles where user_profile_id = %L', :sa));
select tests.denied('1.21 user.manage holder revokes own role', :um,
  format('delete from user_roles where user_profile_id = %L', :um));
select tests.denied('1.22 SUPER_ADMIN revokes own SUPER_ADMIN', :sa,
  format('delete from user_roles where user_profile_id = %L', :sa));
select tests.allowed('1.23 SUPER_ADMIN revokes another SUPER_ADMIN', :sa,
  format('delete from user_roles where user_profile_id = %L', :sa2));
select tests.allowed('1.24 ADMIN revokes MARKETING from a user', :admin,
  format('delete from user_roles where user_profile_id = %L', :mkt));

-- role_scopes follow the user_role they hang off
select tests.denied('1.30 user.manage holder adds a scope to own role assignment', :um,
  format('insert into role_scopes (user_role_id, scope_level) select id, %L from user_roles where user_profile_id = %L', 'ALL', :um));
select tests.allowed('1.31 ADMIN adds a scope to another user''s MARKETING assignment', :admin,
  format('insert into role_scopes (user_role_id, scope_level) select id, %L from user_roles where user_profile_id = %L', 'ALL', :mkt));

-- ---------------------------------------------------------------------------
-- 2. Role definitions (R4)
-- ---------------------------------------------------------------------------
select tests.denied('2.01 role.manage holder adds user.manage to own role', :rm,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'T_ROLE_MANAGER', 'user.manage'));
select tests.denied('2.02 role.manage holder adds a permission they hold to own role', :rm,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'T_ROLE_MANAGER', 'cms.page.read'));
select tests.denied('2.03 role.manage holder adds user.manage to another non-system role', :rm,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'T_EMPTY', 'user.manage'));
select tests.allowed('2.04 role.manage holder adds a held permission to another non-system role', :rm,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'T_EMPTY', 'cms.page.read'));
select tests.denied('2.05 role.manage holder edits a system role (ADMIN)', :rm,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'ADMIN', 'cms.page.read'));
select tests.denied('2.06 role.manage holder flips is_system on SUPER_ADMIN', :rm,
  format('update roles set is_system = false where key = %L', 'SUPER_ADMIN'));
select tests.denied('2.07 role.manage holder creates a system role', :rm,
  'insert into roles (key, name, is_system) values (''T_EVIL'', ''evil'', true)');
select tests.allowed('2.08 role.manage holder creates a non-system role', :rm,
  'insert into roles (key, name, is_system) values (''T_NEW'', ''new'', false)');
select tests.denied('2.09 role.manage holder renames a non-system role to SUPER_ADMIN key', :rm,
  format('update roles set key = %L where key = %L', 'SUPER_ADMIN', 'T_EMPTY'));
select tests.denied('2.10 role.manage holder renames a permission key', :rm,
  format('update permissions set key = %L where key = %L', 'user.manage_x', 'user.manage'));
select tests.denied('2.11 role.manage holder inserts a permission', :rm,
  'insert into permissions (key, module, action) values (''x.y'', ''x'', ''y'')');
select tests.denied('2.12 role.manage holder deletes a grant from a system role', :rm,
  format('delete from role_permissions where role_id = (select id from roles where key = %L)', 'ADMIN'));
select tests.allowed('2.17 role.manage holder deletes grants from a non-system role they do not hold', :rm,
  format('delete from role_permissions where role_id = (select id from roles where key = %L)', 'T_READER'));
select tests.denied('2.13 ADMIN (no role.manage any more) edits a non-system role', :admin,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'T_EMPTY', 'cms.page.read'));
select tests.allowed('2.14 SUPER_ADMIN adds user.manage to a non-system role', :sa,
  format('insert into role_permissions (role_id, permission_id) select r.id, p.id from roles r, permissions p where r.key = %L and p.key = %L', 'T_EMPTY', 'user.manage'));
select tests.allowed('2.15 SUPER_ADMIN edits a system role', :sa,
  format('delete from role_permissions where role_id = (select id from roles where key = %L) and permission_id = (select id from permissions where key = %L)', 'MARKETING', 'cms.page.read'));
select tests.denied('2.16 role.manage holder re-points a grant row (UPDATE)', :rm,
  format('update role_permissions set permission_id = (select id from permissions where key = %L) where role_id = (select id from roles where key = %L)', 'user.manage', 'T_ROLE_MANAGER'));

-- ---------------------------------------------------------------------------
-- 3. Account / role status (R5)
-- ---------------------------------------------------------------------------
select tests.is('3.01 ACTIVE MARKETING user has cms.page.read', :mkt, 'auth_has_permission(''cms.page.read'')', true);
select tests.is('3.02 SUSPENDED user loses permissions immediately', :susp, 'auth_has_permission(''cms.page.read'')', false);
select tests.is('3.03 soft-deleted user loses permissions', :del, 'auth_has_permission(''cms.page.read'')', false);
select tests.is('3.04 INACTIVE role grants nothing', :inact, 'auth_has_permission(''cms.page.read'')', false);
select tests.is('3.05 SUPER_ADMIN is recognised', :sa, 'auth_has_role(''SUPER_ADMIN'')', true);
select tests.is('3.06 ADMIN no longer has role.manage', :admin, 'auth_has_permission(''role.manage'')', false);
select tests.is('3.07 ADMIN keeps user.manage', :admin, 'auth_has_permission(''user.manage'')', true);
select tests.is('3.08 ADMIN keeps cms.page.publish', :admin, 'auth_has_permission(''cms.page.publish'')', true);
select tests.is('3.09 SUPER_ADMIN keeps role.manage', :sa, 'auth_has_permission(''role.manage'')', true);

-- ---------------------------------------------------------------------------
-- 4. user_profiles privileged columns (R6)
-- ---------------------------------------------------------------------------
select tests.denied('4.01 SUSPENDED user re-activates self', :susp,
  format('update user_profiles set account_status = %L where id = %L', 'ACTIVE', :susp));
select tests.denied('4.02 user un-deletes / soft-deletes self', :mkt,
  format('update user_profiles set deleted_at = now() where id = %L', :mkt));
select tests.allowed('4.03 user edits own display_name', :mkt,
  format('update user_profiles set display_name = %L where id = %L', 'new name', :mkt));
select tests.denied('4.04 user.manage holder suspends a SUPER_ADMIN', :um,
  format('update user_profiles set account_status = %L where id = %L', 'SUSPENDED', :sa));
select tests.denied('4.05 ADMIN deletes a SUPER_ADMIN profile', :admin,
  format('delete from user_profiles where id = %L', :sa));
select tests.denied('4.06 user.manage holder deletes own profile', :um,
  format('delete from user_profiles where id = %L', :um));
select tests.allowed('4.07 user.manage holder suspends a regular user', :um,
  format('update user_profiles set account_status = %L where id = %L', 'SUSPENDED', :mkt));
select tests.allowed('4.08 SUPER_ADMIN suspends another SUPER_ADMIN', :sa,
  format('update user_profiles set account_status = %L where id = %L', 'SUSPENDED', :sa2));
select tests.denied('4.09 user changes own profile id', :mkt,
  format('update user_profiles set id = %L where id = %L', :target, :mkt));
select tests.denied('4.10 user.manage holder changes own account_status', :um,
  format('update user_profiles set account_status = %L where id = %L', 'INVITED', :um));

-- ---------------------------------------------------------------------------
-- 5. Seed sanity
-- ---------------------------------------------------------------------------
insert into test_results
select '5.01 ADMIN seed excludes role.manage', not exists (
  select 1 from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'ADMIN' and p.key = 'role.manage'), null;
insert into test_results
select '5.03 ADMIN holds every permission except role.manage and the seeds/0031 sensitive keys', not exists (
  select 1 from permissions p where p.key <> all(array['role.manage',
    'finance.cost.read', 'finance.cost.update', 'quote.discount.approve',
    'customer.export', 'campaign.send', 'integration.manage',
    'group_tour.cost.read', 'group_tour.cost.update',
    'ai_import.accept_incomplete', 'ai_import.self_approve',
    'supplier.rates.read']) and not exists (
    select 1 from role_permissions rp join roles r on r.id = rp.role_id
    where r.key = 'ADMIN' and rp.permission_id = p.id)), null;
insert into test_results
select '5.02 SUPER_ADMIN still holds every permission', not exists (
  select 1 from permissions p where not exists (
    select 1 from role_permissions rp join roles r on r.id = rp.role_id
    where r.key = 'SUPER_ADMIN' and rp.permission_id = p.id)), null;

-- ---------------------------------------------------------------------------
-- Report
-- ---------------------------------------------------------------------------
\o
\pset footer off
select case when ok then 'PASS' else 'FAIL' end as result, label, detail
from test_results order by label;

select format('%s passed, %s failed', count(*) filter (where ok), count(*) filter (where not ok)) as summary
from test_results;

do $$
begin
  if exists (select 1 from test_results where not ok) then
    raise exception 'RBAC tests failed';
  end if;
end $$;
