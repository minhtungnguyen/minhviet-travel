-- lead_pipeline.test.sql
-- RLS tests for migrations/0041_lead_pipeline.sql + policies/0026: the new
-- stages, the lost-reason rule, and who may see / edit the deal value
-- (only CEO, Trưởng phòng KD and system admins; never a sale).
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('55555555-5555-4555-8555-000000000001', 'admin-p@test.local'),
  ('55555555-5555-4555-8555-000000000002', 'sale1-p@test.local'),
  ('55555555-5555-4555-8555-000000000003', 'sale2-p@test.local'),
  ('55555555-5555-4555-8555-000000000004', 'ceo-p@test.local'),
  ('55555555-5555-4555-8555-000000000005', 'salesmgr-p@test.local'),
  ('55555555-5555-4555-8555-000000000006', 'ops-p@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('55555555-5555-4555-8555-000000000001', 'Quản trị', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000002', 'Sale Một', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000003', 'Sale Hai', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000004', 'Giám đốc', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000005', 'Trưởng phòng KD', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000006', 'Điều hành', 'ACTIVE');
-- Sale Một and the sales manager share a department (team scope).
insert into employee_profiles (user_profile_id, department_id) values
  ('55555555-5555-4555-8555-000000000002', '00000000-0000-4000-8000-000000000031'),
  ('55555555-5555-4555-8555-000000000005', '00000000-0000-4000-8000-000000000031');
insert into user_roles (user_profile_id, role_id)
select '55555555-5555-4555-8555-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '55555555-5555-4555-8555-000000000002'::uuid, id from roles where key = 'SALES' union all
select '55555555-5555-4555-8555-000000000003'::uuid, id from roles where key = 'SALES' union all
select '55555555-5555-4555-8555-000000000004'::uuid, id from roles where key = 'CEO' union all
select '55555555-5555-4555-8555-000000000005'::uuid, id from roles where key = 'SALES_MANAGER' union all
select '55555555-5555-4555-8555-000000000006'::uuid, id from roles where key = 'OPS_MANAGER';

insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, sales_stage) values
  ('e1000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả A', '0900000201', '55555555-5555-4555-8555-000000000002', 'contacted'),
  ('e1000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả B', '0900000202', '55555555-5555-4555-8555-000000000003', 'quoted');
insert into lead_deal_values (submission_id, estimated_value) values ('e1000000-0000-4000-8000-000000000001', 150000000), ('e1000000-0000-4000-8000-000000000002', 90000000);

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


-- Stages
select from pg_temp.check_sql('sale moves own lead to quoted', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'quoted' where id = 'e1000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('sale moves own lead to negotiating', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'negotiating' where id = 'e1000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('unknown stage refused', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'hot' where id = 'e1000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('stage change stamps stage_changed_at', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'won' where id = 'e1000000-0000-4000-8000-000000000001'$q$,
  $q$select stage_changed_at is not null from form_submissions where id = 'e1000000-0000-4000-8000-000000000001'$q$);

-- Lost reason
select from pg_temp.check_sql('lost without reason refused', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'lost' where id = 'e1000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('lost with reason accepted', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'lost', lost_reason = 'Giá cao', lost_note = 'Khách chọn bên khác rẻ hơn 5%' where id = 'e1000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('reason on a non-lost lead refused', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set lost_reason = 'Giá cao' where id = 'e1000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('note over 500 chars refused', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'lost', lost_reason = 'Khác', lost_note = repeat('a', 501) where id = 'e1000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('reopening a lost lead clears the reason', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'lost', lost_reason = 'Giá cao' where id = 'e1000000-0000-4000-8000-000000000001';
     update form_submissions set sales_stage = 'contacted' where id = 'e1000000-0000-4000-8000-000000000001'$q$,
  $q$select lost_reason is null and lost_note is null from form_submissions where id = 'e1000000-0000-4000-8000-000000000001'$q$);
select from pg_temp.check_sql('sale cannot change stage of sale 2 lead', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set sales_stage = 'won' where id = 'e1000000-0000-4000-8000-000000000002'$q$, false);

-- Deal value: who sees
select from pg_temp.check_sql('sale cannot read any deal value', 'authenticated', '55555555-5555-4555-8555-000000000002',
  'select * from lead_deal_values', false);
select from pg_temp.check_sql('ops manager cannot read deal values', 'authenticated', '55555555-5555-4555-8555-000000000006',
  'select * from lead_deal_values', false);
select from pg_temp.check_sql('anon cannot read deal values', 'anon', null,
  'select * from lead_deal_values', false);
select from pg_temp.check_sql('CEO reads deal values', 'authenticated', '55555555-5555-4555-8555-000000000004',
  $q$select * from lead_deal_values where submission_id = 'e1000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('sales manager cannot read value of a lead outside the team', 'authenticated', '55555555-5555-4555-8555-000000000005',
  $q$select * from lead_deal_values where submission_id = 'e1000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('sales manager reads value of a team lead', 'authenticated', '55555555-5555-4555-8555-000000000005',
  $q$select * from lead_deal_values where submission_id = 'e1000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('super admin reads deal values', 'authenticated', '55555555-5555-4555-8555-000000000001',
  'select * from lead_deal_values', true);

-- Deal value: who writes
select from pg_temp.check_sql('sale cannot set a deal value', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update lead_deal_values set estimated_value = 1 where submission_id = 'e1000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('sale cannot insert a deal value', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$insert into lead_deal_values (submission_id, estimated_value) values ('e1000000-0000-4000-8000-000000000001', 5)$q$, false);
select from pg_temp.check_sql('CEO updates a deal value', 'authenticated', '55555555-5555-4555-8555-000000000004',
  $q$update lead_deal_values set estimated_value = 200000000 where submission_id = 'e1000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('negative value refused', 'authenticated', '55555555-5555-4555-8555-000000000004',
  $q$update lead_deal_values set estimated_value = -1 where submission_id = 'e1000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('updated_by is the caller', '55555555-5555-4555-8555-000000000005',
  $q$update lead_deal_values set estimated_value = 120000000 where submission_id = 'e1000000-0000-4000-8000-000000000001'$q$,
  $q$select updated_by = '55555555-5555-4555-8555-000000000005' from lead_deal_values where submission_id = 'e1000000-0000-4000-8000-000000000001'$q$);

-- Config
select from pg_temp.check_sql('sale reads stage labels and reasons', 'authenticated', '55555555-5555-4555-8555-000000000002',
  'select * from lead_pipeline_config()', true);
select pg_temp.check_after('config has 6 labels + reasons', '55555555-5555-4555-8555-000000000002',
  'select 1',
  $q$select count(*) = 7 from setting_definitions where key like 'leads.stage\_label\_%' or key = 'leads.lost_reasons'$q$);
select from pg_temp.check_sql('anon cannot call config', 'anon', null,
  'select * from lead_pipeline_config()', false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'lead_pipeline: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'lead_pipeline: OK'
