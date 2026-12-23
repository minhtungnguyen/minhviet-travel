-- mfa_aal2.test.sql
-- policies/0041: a person who turned two-factor on has no staff rights in a
-- password-only (aal1) session, and everything as before after the code.
-- Run with database/tests/run.sh.

\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema if not exists tests;
create temp table test_results (label text, ok boolean, detail text);

-- Runs a one-value query as an end user with the given session level.
create or replace function tests.as_level(uid uuid, level text, sql text)
returns text
language plpgsql
as $$
declare
  v text;
begin
  perform set_config('request.jwt.claim.sub', uid::text, true);
  perform set_config('request.jwt.claims', case when level is null then '' else jsonb_build_object('sub', uid, 'aal', level)::text end, true);
  perform set_config('role', 'authenticated', true);
  begin
    execute sql into v;
  exception when others then
    v := 'error ' || sqlstate;
  end;
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  return coalesce(v, 'null');
end;
$$;

create or replace function tests.eq(label text, got text, expected text)
returns void
language sql
as $$
  insert into test_results values (label, got = expected, 'got ' || got || ', expected ' || expected);
$$;

-- 01 enrolled SUPER_ADMIN, 02 SUPER_ADMIN without two-factor,
-- 03 SUPER_ADMIN who only started the set-up (unverified).
insert into auth.users (id) select ('00000000-0000-0000-0000-00000000000' || i)::uuid from generate_series(1, 3) i;
insert into user_profiles (id, display_name, account_status)
  select ('00000000-0000-0000-0000-00000000000' || i)::uuid, 'u' || i, 'ACTIVE' from generate_series(1, 3) i;
insert into user_roles (user_profile_id, role_id)
  select u.id, r.id from user_profiles u, roles r where r.key = 'SUPER_ADMIN';
insert into auth.mfa_factors (user_id, status) values
  ('00000000-0000-0000-0000-000000000001', 'verified'),
  ('00000000-0000-0000-0000-000000000001', 'unverified'),
  ('00000000-0000-0000-0000-000000000003', 'unverified');
insert into user_organization_memberships (user_profile_id, organization_id, status)
  select u.id, o.id, 'ACTIVE' from user_profiles u, (select id from organizations limit 1) o;

\set one '''00000000-0000-0000-0000-000000000001'''
\set two '''00000000-0000-0000-0000-000000000002'''
\set three '''00000000-0000-0000-0000-000000000003'''

-- Every helper: closed at aal1, open at aal2, unchanged without two-factor.
create temp table helpers (expr text, open_value text);
insert into helpers values
  ('auth_mfa_ok()', 'true'),
  ('auth_has_permission(''user.manage'')', 'true'),
  ('auth_has_role(''SUPER_ADMIN'')', 'true'),
  ('auth_is_active_account()', 'true'),
  ('auth_can_grant_role((select id from roles where key = ''SUPER_ADMIN''))', 'true'),
  ('coalesce(auth_lead_scope(), ''none'') = ''all''', 'true'),
  ('auth_can_see_lead(null, null)', 'true'),
  ('exists (select 1 from auth_user_organization_ids())', 'true'),
  ('exists (select 1 from auth_user_website_ids())', 'true'),
  ('(select count(*) from user_profiles) = 3', 'true'),
  ('exists (select 1 from list_lead_assignees())', 'true');

select tests.eq('aal1 closed: ' || expr, tests.as_level(:one, 'aal1', 'select (' || expr || ')::text'), 'false') from helpers;
select tests.eq('no aal claim closed: ' || expr, tests.as_level(:one, null, 'select (' || expr || ')::text'), 'false') from helpers;
select tests.eq('aal2 open: ' || expr, tests.as_level(:one, 'aal2', 'select (' || expr || ')::text'), open_value) from helpers;
select tests.eq('not enrolled unchanged: ' || expr, tests.as_level(:two, 'aal1', 'select (' || expr || ')::text'), open_value) from helpers;
select tests.eq('unfinished set-up unchanged: ' || expr, tests.as_level(:three, 'aal1', 'select (' || expr || ')::text'), open_value) from helpers;

-- What the sign-in screens need before the code is typed.
select tests.eq('aal1 reads own profile', tests.as_level(:one, 'aal1', 'select count(*)::text from user_profiles'), '1');
select tests.eq('aal1 reads own role and permissions', tests.as_level(:one, 'aal1',
  'select (count(*) > 0)::text from user_roles ur join roles r on r.id = ur.role_id join role_permissions rp on rp.role_id = r.id join permissions p on p.id = rp.permission_id where ur.user_profile_id = auth.uid()'), 'true');
select tests.eq('aal1 reads own membership', tests.as_level(:one, 'aal1', 'select count(*)::text from user_organization_memberships'), '1');
select tests.eq('aal1 saves own last sign-in', tests.as_level(:one, 'aal1',
  'with u as (update user_profiles set last_login_at = now() where id = auth.uid() returning 1) select count(*)::text from u'), '1');

-- The web server recognises a department head by position before two-factor is on.
insert into departments (id, organization_id, name, code) select '00000000-0000-0000-0000-0000000000d1', id, 'Test', 'TEST_MFA' from organizations limit 1;
insert into positions (id, department_id, title, level) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1', 'Trưởng phòng', 1);
insert into auth.users (id) values ('00000000-0000-0000-0000-000000000004');
insert into user_profiles (id, display_name, account_status) values ('00000000-0000-0000-0000-000000000004', 'head', 'ACTIVE');
insert into user_roles (user_profile_id, role_id) select '00000000-0000-0000-0000-000000000004', id from roles where key = 'MARKETING';
insert into user_organization_memberships (user_profile_id, organization_id, status) select '00000000-0000-0000-0000-000000000004', id, 'ACTIVE' from organizations limit 1;
insert into employee_profiles (user_profile_id, department_id, position_id) values ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000e1');
select tests.eq('head without two-factor: own position is readable', tests.as_level('00000000-0000-0000-0000-000000000004', 'aal1',
  'select p.level::text from employee_profiles e join positions p on p.id = e.position_id where e.user_profile_id = auth.uid()'), '1');

-- Writes to other people and staff data.
select tests.eq('aal1 cannot suspend a colleague', tests.as_level(:one, 'aal1',
  'with u as (update user_profiles set account_status = ''SUSPENDED'' where id = ''00000000-0000-0000-0000-000000000002'' returning 1) select count(*)::text from u'), '0');
select tests.eq('aal1 cannot change settings', tests.as_level(:one, 'aal1',
  'with u as (update setting_values set updated_at = now() returning 1) select count(*)::text from u'), '0');

-- No staff policy may get past the check: every policy for `authenticated`
-- that is not public-read, own-row, a catalogue or retired must depend on a
-- function that ends in auth_mfa_ok().
create temp table gated as
with recursive g(name) as (
  select 'auth_mfa_ok'::text
  union
  select p.proname::text collate "default" from g join pg_proc p on p.pronamespace = 'public'::regnamespace and p.prosrc ~ ('\m' || g.name || '\M')
)
select name from g;
insert into test_results
select 'policy goes through the check: ' || tablename || '.' || policyname, false, left(coalesce(qual, with_check), 160)
from pg_policies p
where 'authenticated' = any (roles) and not ('anon' = any (roles))
  and not exists (select 1 from gated g where coalesce(p.qual, '') || ' ' || coalesce(p.with_check, '') ~ ('\m' || g.name || '\M'))
  and coalesce(qual, with_check) <> 'false'
  and policyname not in ('self_read_profile', 'self_update_profile', 'staff_read_roles', 'staff_read_permissions', 'staff_read_role_permissions', 'staff_read_setting_definitions');

-- Same for SECURITY DEFINER functions staff can call directly.
insert into test_results
select 'definer function goes through the check: ' || p.oid::regprocedure, false, ''
from pg_proc p
where p.pronamespace = 'public'::regnamespace and p.prosecdef and p.prorettype <> 'trigger'::regtype
  and has_function_privilege('authenticated', p.oid, 'execute') and not has_function_privilege('anon', p.oid, 'execute')
  and p.proname not in (select name from gated)
  and p.proname <> 'user_is_super_admin';

select tests.eq('anon cannot call auth_mfa_ok', has_function_privilege('anon', 'auth_mfa_ok()', 'execute')::text, 'false');

-- The rollback file restores the old behaviour.
\i database/production/rollback_policies_0041.sql
select tests.eq('after rollback aal1 is open again', tests.as_level(:one, 'aal1', 'select auth_has_permission(''user.manage'')::text'), 'true');

\echo
select label, detail from test_results where not ok;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from test_results;
do $$ begin
  if exists (select 1 from test_results where not ok) then raise exception 'mfa_aal2 tests failed'; end if;
end $$;
