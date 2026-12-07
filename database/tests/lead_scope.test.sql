-- lead_scope.test.sql
-- RLS tests for migrations/0035_lead_assignment.sql + policies/0022_lead_scope.sql:
-- sale sees only own leads, manager (scope all) sees and assigns everything,
-- department scope, claim mode, nobody without assign can hand a lead away.
-- Throw-away local Postgres only (database/tests/run.sh). Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Users: A = CEO-like SUPER_ADMIN (all), S1/S2 = SALES (own), T = SALES with
-- DEPARTMENT scope (team, dept MICE), M = MARKETING (no lead access).
insert into auth.users (id, email) values
  ('33333333-3333-4333-8333-000000000001', 'admin@test.local'),
  ('33333333-3333-4333-8333-000000000002', 'sale1@test.local'),
  ('33333333-3333-4333-8333-000000000003', 'sale2@test.local'),
  ('33333333-3333-4333-8333-000000000004', 'team@test.local'),
  ('33333333-3333-4333-8333-000000000005', 'mkt@test.local'),
  ('33333333-3333-4333-8333-000000000006', 'suspended@test.local'),
  ('33333333-3333-4333-8333-000000000007', 'salesmgr@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('33333333-3333-4333-8333-000000000001', 'Quản trị A', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000002', 'Sale Một', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000003', 'Sale Hai', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000004', 'Trưởng nhóm MICE', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000005', 'Marketing', 'ACTIVE'),
  ('33333333-3333-4333-8333-000000000006', 'Sale Nghỉ', 'SUSPENDED'),
  ('33333333-3333-4333-8333-000000000007', 'Trưởng KD', 'ACTIVE');
insert into employee_profiles (user_profile_id, department_id) values
  ('33333333-3333-4333-8333-000000000003', '00000000-0000-4000-8000-000000000031'),
  ('33333333-3333-4333-8333-000000000004', '00000000-0000-4000-8000-000000000031'),
  ('33333333-3333-4333-8333-000000000007', '00000000-0000-4000-8000-000000000031');
insert into user_roles (user_profile_id, role_id)
select '33333333-3333-4333-8333-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '33333333-3333-4333-8333-000000000002'::uuid, id from roles where key = 'SALES' union all
select '33333333-3333-4333-8333-000000000003'::uuid, id from roles where key = 'SALES' union all
select '33333333-3333-4333-8333-000000000004'::uuid, id from roles where key = 'SALES' union all
select '33333333-3333-4333-8333-000000000005'::uuid, id from roles where key = 'MARKETING' union all
select '33333333-3333-4333-8333-000000000006'::uuid, id from roles where key = 'SALES' union all
select '33333333-3333-4333-8333-000000000007'::uuid, id from roles where key = 'SALES_MANAGER';
insert into role_scopes (user_role_id, scope_level)
select ur.id, 'DEPARTMENT' from user_roles ur where ur.user_profile_id = '33333333-3333-4333-8333-000000000004';

-- Leads (fake): L1 unassigned, L2 -> S1, L3 -> S2 (dept MICE via trigger), L4 -> suspended sale.
insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to) values
  ('d0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Thử Một', '0900000001', null),
  ('d0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Thử Hai', '0900000002', '33333333-3333-4333-8333-000000000002'),
  ('d0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'corporate', 'Khách Thử Ba', '0900000003', '33333333-3333-4333-8333-000000000003'),
  ('d0000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Thử Bốn', '0900000004', '33333333-3333-4333-8333-000000000006');

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;

-- Run `sql` as a role/user; expect_ok = (no error and > 0 rows touched).
create or replace function pg_temp.check_sql(label text, role_name text, uid text, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
    execute format('set local role %I', role_name);
    execute sql;
    get diagnostics n = row_count;
    reset role;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  insert into results values (label, (err is null and n > 0) = expect_ok, coalesce(err, 'ok rows=' || n));
end $$;

-- Count visible leads as a user (exact number expected).
create or replace function pg_temp.check_count(label text, uid text, expected int)
returns void language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  set local role authenticated;
  select count(*) into n from form_submissions;
  reset role;
  insert into results values (label, n = expected, 'saw ' || n || ', expected ' || expected);
end $$;

-- Run `upd` as a user, then evaluate boolean `probe` as postgres; undo both.
create or replace function pg_temp.check_after(label text, uid text, upd text, probe text)
returns void language plpgsql as $$
declare ok boolean; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', uid, true);
    set local role authenticated;
    execute upd;
    reset role;
    execute probe into ok;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  insert into results values (label, err is null and coalesce(ok, false), coalesce(err, 'probe=' || coalesce(ok::text, 'null')));
end $$;

-- Who holds forms.submission.assign (policies/0022 + seeds/0032)
insert into results
select 'assign holders', array_agg(r.key order by r.key) = array['ADMIN', 'CEO', 'MANAGER', 'SALES_MANAGER', 'SUPER_ADMIN'], array_agg(r.key order by r.key)::text
from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
where p.key = 'forms.submission.assign';

-- Trigger stamped the department of the assignee.
insert into results
select 'trigger stamps assignee department', department_id = '00000000-0000-4000-8000-000000000031', coalesce(department_id::text, 'null')
from form_submissions where id = 'd0000000-0000-4000-8000-000000000003';

-- Scope function
begin;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-000000000002', true);
set local role authenticated;
insert into results select 'sale scope is own', auth_lead_scope() = 'own', coalesce(auth_lead_scope(), 'null');
reset role;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-000000000004', true);
set local role authenticated;
insert into results select 'department role_scope gives team', auth_lead_scope() = 'team', coalesce(auth_lead_scope(), 'null');
reset role;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-000000000001', true);
set local role authenticated;
insert into results select 'admin scope is all', auth_lead_scope() = 'all', coalesce(auth_lead_scope(), 'null');
reset role;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-000000000005', true);
set local role authenticated;
insert into results select 'marketing has no lead scope', auth_lead_scope() is null, coalesce(auth_lead_scope(), 'null');
reset role;
commit;

-- Visibility (default mode "managers")
begin; select pg_temp.check_count('admin sees all 4', '33333333-3333-4333-8333-000000000001', 4); commit;
begin; select pg_temp.check_count('sale 1 sees only own (1)', '33333333-3333-4333-8333-000000000002', 1); commit;
begin; select pg_temp.check_count('sale 2 sees only own (1)', '33333333-3333-4333-8333-000000000003', 1); commit;
begin; select pg_temp.check_count('team lead sees dept MICE (1)', '33333333-3333-4333-8333-000000000004', 1); commit;
begin; select pg_temp.check_count('sales manager (team default) sees dept MICE (1)', '33333333-3333-4333-8333-000000000007', 1); commit;
begin; select pg_temp.check_count('marketing sees none', '33333333-3333-4333-8333-000000000005', 0); commit;
begin; select pg_temp.check_count('suspended sale sees none', '33333333-3333-4333-8333-000000000006', 0); commit;
select from pg_temp.check_sql('anon sees none', 'anon', null, 'select id from form_submissions', false);
select from pg_temp.check_sql('sale 1 cannot read sale 2 lead by id', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$select phone from form_submissions where id = 'd0000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('sale 1 cannot see unassigned lead', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$select id from form_submissions where assigned_to is null$q$, false);

-- Writes
select from pg_temp.check_sql('sale 1 updates own stage', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set sales_stage = 'contacted' where id = 'd0000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('sale 1 cannot update sale 2 lead', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set sales_stage = 'lost' where id = 'd0000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('sale 1 cannot hand own lead to sale 2', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000003' where id = 'd0000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('sale 1 cannot drop own lead', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set assigned_to = null where id = 'd0000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('sale 1 cannot claim unassigned in managers mode', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000002' where id = 'd0000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('admin assigns unassigned lead to sale 1', 'authenticated', '33333333-3333-4333-8333-000000000001',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000002' where id = 'd0000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('admin reassigns sale 2 lead to sale 1', 'authenticated', '33333333-3333-4333-8333-000000000001',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000002' where id = 'd0000000-0000-4000-8000-000000000004'$q$, true);
select from pg_temp.check_sql('team lead (no assign perm) cannot reassign in team', 'authenticated', '33333333-3333-4333-8333-000000000004',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000004' where id = 'd0000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('sales manager reassigns within team', 'authenticated', '33333333-3333-4333-8333-000000000007',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000004' where id = 'd0000000-0000-4000-8000-000000000003'$q$, true);
select from pg_temp.check_sql('sales manager cannot move lead out of team view', 'authenticated', '33333333-3333-4333-8333-000000000007',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000002' where id = 'd0000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('team lead updates team lead stage', 'authenticated', '33333333-3333-4333-8333-000000000004',
  $q$update form_submissions set sales_stage = 'won' where id = 'd0000000-0000-4000-8000-000000000003'$q$, true);
select pg_temp.check_after('sale cannot forge assigned_by / department', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set assigned_by = '33333333-3333-4333-8333-000000000005', department_id = '00000000-0000-4000-8000-000000000032' where id = 'd0000000-0000-4000-8000-000000000002'$q$,
  $q$select assigned_by is null and department_id is null from form_submissions where id = 'd0000000-0000-4000-8000-000000000002'$q$);

select pg_temp.check_after('assign stamps assigned_by + department', '33333333-3333-4333-8333-000000000001',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000003' where id = 'd0000000-0000-4000-8000-000000000001'$q$,
  $q$select assigned_by = '33333333-3333-4333-8333-000000000001' and assigned_at is not null and department_id = '00000000-0000-4000-8000-000000000031' from form_submissions where id = 'd0000000-0000-4000-8000-000000000001'$q$);

-- Assignee list: names for staff, nothing for marketing
begin;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-000000000001', true);
set local role authenticated;
insert into results select 'assignee list has 5 active lead workers', count(*) = 5, count(*)::text from list_lead_assignees();
reset role;
select set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-000000000005', true);
set local role authenticated;
insert into results select 'marketing gets empty assignee list', count(*) = 0, count(*)::text from list_lead_assignees();
reset role;
commit;
select from pg_temp.check_sql('anon cannot call list_lead_assignees', 'anon', null, 'select * from list_lead_assignees()', false);

-- Claim mode
insert into setting_values (setting_definition_id, scope_level, scope_resource_id, value)
select id, 'ORGANIZATION', '00000000-0000-4000-8000-000000000001', 'true'::jsonb from setting_definitions where key = 'leads.sales_can_claim_unassigned';
begin; select pg_temp.check_count('claim mode: sale 1 sees own + unassigned (2)', '33333333-3333-4333-8333-000000000002', 2); commit;
select from pg_temp.check_sql('claim mode: sale 1 claims unassigned for self', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000002' where id = 'd0000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('claim mode: sale 1 cannot claim for sale 2', 'authenticated', '33333333-3333-4333-8333-000000000002',
  $q$update form_submissions set assigned_to = '33333333-3333-4333-8333-000000000003' where id = 'd0000000-0000-4000-8000-000000000001'$q$, false);

-- Service role (form submission path) still inserts unassigned leads.
select from pg_temp.check_sql('service role inserts a lead', 'service_role', null,
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Web', '0900000009')$q$, true);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'lead_scope: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'lead_scope: OK'
