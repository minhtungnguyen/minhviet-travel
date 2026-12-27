-- ai_control_sales_assistant.test.sql
-- RLS tests for migrations/0059, policies/0042, seeds/0068. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('59595959-5959-4595-8595-000000000001', 'admin-s@test.local'),
  ('59595959-5959-4595-8595-000000000002', 'sale1-s@test.local'),
  ('59595959-5959-4595-8595-000000000003', 'sale2-s@test.local'),
  ('59595959-5959-4595-8595-000000000004', 'mgr-s@test.local'),
  ('59595959-5959-4595-8595-000000000005', 'mkt-s@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('59595959-5959-4595-8595-000000000001', 'admin', 'ACTIVE'),
  ('59595959-5959-4595-8595-000000000002', 'sale1', 'ACTIVE'),
  ('59595959-5959-4595-8595-000000000003', 'sale2', 'ACTIVE'),
  ('59595959-5959-4595-8595-000000000004', 'mgr', 'ACTIVE'),
  ('59595959-5959-4595-8595-000000000005', 'mkt', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '59595959-5959-4595-8595-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '59595959-5959-4595-8595-000000000002'::uuid, id from roles where key = 'SALES' union all
select '59595959-5959-4595-8595-000000000003'::uuid, id from roles where key = 'SALES' union all
select '59595959-5959-4595-8595-000000000004'::uuid, id from roles where key = 'SALES_MANAGER' union all
select '59595959-5959-4595-8595-000000000005'::uuid, id from roles where key = 'MARKETING';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '59595959-%';
-- sale 1 and the manager share a department; sale 2 is elsewhere
insert into employee_profiles (user_profile_id, department_id) values
  ('59595959-5959-4595-8595-000000000002', '00000000-0000-4000-8000-000000000031'),
  ('59595959-5959-4595-8595-000000000004', '00000000-0000-4000-8000-000000000031');

insert into ai_runs (id, website_id, worker_key, status, title, cost_usd, created_by) values
  ('a5900000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'ai-sale', 'waiting', 'Quảng Châu', 0.03, '59595959-5959-4595-8595-000000000002'),
  ('a5900000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'ai-sale', 'waiting', 'Sapa', 0.03, '59595959-5959-4595-8595-000000000003'),
  ('a5900000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'ai-khac', 'waiting', 'Việc của AI khác', 0.03, '59595959-5959-4595-8595-000000000002');
insert into sales_assist_requests (id, website_id, run_id, customer_text, created_by) values
  ('a5900000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000003', 'a5900000-0000-4000-8000-000000000001', 'Đi Trung Quốc dịp Tết', '59595959-5959-4595-8595-000000000002'),
  ('a5900000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000003', 'a5900000-0000-4000-8000-000000000002', 'Đi Sapa', '59595959-5959-4595-8595-000000000003');

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;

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

\set admin '''59595959-5959-4595-8595-000000000001'''
\set sale1 '''59595959-5959-4595-8595-000000000002'''
\set sale2 '''59595959-5959-4595-8595-000000000003'''
\set mgr '''59595959-5959-4595-8595-000000000004'''
\set mkt '''59595959-5959-4595-8595-000000000005'''

create or replace function pg_temp.check_count(label text, uid text, tbl text, expected int)
returns void language plpgsql as $$
declare n int;
begin
  perform set_config('request.jwt.claim.sub', uid, true);
  set local role authenticated;
  execute format('select count(*) from %I', tbl) into n;
  reset role;
  insert into results values (label, n = expected, 'saw ' || n || ', expected ' || expected);
end $$;

-- Switches
select from pg_temp.check_sql('1.1 admin stops every AI', 'authenticated', :admin, $q$insert into ai_switches (website_id, worker_key, is_on, reason) values ('00000000-0000-4000-8000-000000000003', 'all', false, 'Thử')$q$, true);
select from pg_temp.check_sql('1.2 sale cannot stop AIs', 'authenticated', :sale1, $q$insert into ai_switches (website_id, worker_key, is_on, reason) values ('00000000-0000-4000-8000-000000000003', 'all', false, 'Thử')$q$, false);
select from pg_temp.check_sql('1.3 sales manager cannot stop AIs', 'authenticated', :mgr, $q$insert into ai_switches (website_id, worker_key, is_on, reason) values ('00000000-0000-4000-8000-000000000003', 'all', false, 'Thử')$q$, false);
select from pg_temp.check_sql('1.4 anon cannot read switches', 'anon', null, $q$select 1 from ai_switches$q$, false);
select from pg_temp.check_sql('1.5 odd key refused', 'authenticated', :admin, $q$insert into ai_switches (website_id, worker_key, is_on, reason) values ('00000000-0000-4000-8000-000000000003', 'X; drop', false, 'Thử')$q$, false);
insert into ai_switches (website_id, worker_key, is_on) values ('00000000-0000-4000-8000-000000000003', 'ai-sale', false);
select from pg_temp.check_sql('1.6 sale sees that an AI is off', 'authenticated', :sale1, $q$select 1 from ai_switches$q$, true);
select from pg_temp.check_sql('1.7 sale cannot turn it back on', 'authenticated', :sale1, $q$update ai_switches set is_on = true$q$, false);
select pg_temp.check_after('1.8 who switched is stamped by the database', :admin,
  $q$insert into ai_switches (website_id, worker_key, is_on, updated_by) values ('00000000-0000-4000-8000-000000000003', 'all', false, '59595959-5959-4595-8595-000000000002')$q$,
  $q$select updated_by = '59595959-5959-4595-8595-000000000001' from ai_switches where worker_key = 'all'$q$);
select from pg_temp.check_sql('1.9 nobody deletes a switch', 'authenticated', :admin, $q$delete from ai_switches$q$, false);

-- Run log
select pg_temp.check_count('2.1 admin sees every AI run', :admin, 'ai_runs', 3);
select pg_temp.check_count('2.2 sale sees own sales runs only', :sale1, 'ai_runs', 1);
select pg_temp.check_count('2.3 manager sees the department', :mgr, 'ai_runs', 1);
select pg_temp.check_count('2.4 marketing sees none', :mkt, 'ai_runs', 0);
select from pg_temp.check_sql('2.5 cost cannot be edited', 'authenticated', :admin, $q$update ai_runs set cost_usd = 0$q$, false);
select from pg_temp.check_sql('2.6 no fake run', 'authenticated', :admin, $q$insert into ai_runs (website_id, worker_key) values ('00000000-0000-4000-8000-000000000003', 'ai-sale')$q$, false);

-- Requests
select pg_temp.check_count('3.1 sale 1 sees own request', :sale1, 'sales_assist_requests', 1);
select pg_temp.check_count('3.2 sale 2 sees own request', :sale2, 'sales_assist_requests', 1);
select pg_temp.check_count('3.3 manager sees the department', :mgr, 'sales_assist_requests', 1);
select pg_temp.check_count('3.4 admin sees all', :admin, 'sales_assist_requests', 2);
select pg_temp.check_count('3.5 marketing sees none', :mkt, 'sales_assist_requests', 0);
select from pg_temp.check_sql('3.6 sale marks own request as sent', 'authenticated', :sale1, $q$update sales_assist_requests set sent_at = now(), sent_channel = 'zalo', final_message = 'Dạ', rating = 'good'$q$, true);
select from pg_temp.check_sql('3.7 manager cannot mark it for them', 'authenticated', :mgr, $q$update sales_assist_requests set sent_at = now()$q$, false);
select from pg_temp.check_sql('3.8 AI output cannot be rewritten', 'authenticated', :sale1, $q$update sales_assist_requests set suggestion = '{}'$q$, false);
select from pg_temp.check_sql('3.9 sale cannot insert directly', 'authenticated', :sale1, $q$insert into sales_assist_requests (website_id, customer_text) values ('00000000-0000-4000-8000-000000000003', 'x')$q$, false);
select from pg_temp.check_sql('3.10 nobody deletes', 'authenticated', :admin, $q$delete from sales_assist_requests$q$, false);
select from pg_temp.check_sql('3.11 anon reads nothing', 'anon', null, $q$select 1 from sales_assist_requests$q$, false);

-- Seeded permissions
insert into results select '4.1 ai_hub.control holders', array_agg(r.key order by r.key) = array['ADMIN', 'CEO', 'SUPER_ADMIN'], array_agg(r.key order by r.key)::text
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id where p.key = 'ai_hub.control';
insert into results select '4.2 sales_assistant.run holders', array_agg(r.key order by r.key) = array['ADMIN', 'CEO', 'MANAGER', 'SALES', 'SALES_MANAGER', 'SUPER_ADMIN'], array_agg(r.key order by r.key)::text
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id where p.key = 'sales_assistant.run';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'ai_control_sales_assistant: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'ai_control_sales_assistant: OK'
