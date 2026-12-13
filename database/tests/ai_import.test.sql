-- ai_import.test.sql
-- RLS + guard-trigger tests for migrations/0046_ai_import_jobs.sql,
-- policies/0029 and seeds/0046. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- 1 SUPER_ADMIN (run + approve), 1 PRODUCT (run only), 1 SALES (nothing)
insert into auth.users (id, email) values
  ('66666666-6666-4666-8666-000000000001', 'admin-ai@test.local'),
  ('66666666-6666-4666-8666-000000000002', 'product-ai@test.local'),
  ('66666666-6666-4666-8666-000000000003', 'sale-ai@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('66666666-6666-4666-8666-000000000001', 'Chủ', 'ACTIVE'),
  ('66666666-6666-4666-8666-000000000002', 'Sản phẩm', 'ACTIVE'),
  ('66666666-6666-4666-8666-000000000003', 'Sale', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '66666666-6666-4666-8666-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '66666666-6666-4666-8666-000000000002'::uuid, id from roles where key = 'PRODUCT' union all
select '66666666-6666-4666-8666-000000000003'::uuid, id from roles where key = 'SALES';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '66666666-%';

-- Written as the worker (postgres, auth.uid() null): j1 ready by product, j2 failed by product, j3 imported, j4 failed by admin
insert into ai_import_jobs (id, website_id, status, source_files, extraction, model, input_tokens, output_tokens, cost_usd, created_by) values
  ('a6000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'ready', '[{"name":"tour.docx"}]', '{"tours":[]}', 'claude-sonnet-5-5', 1000, 2000, 0.022, '66666666-6666-4666-8666-000000000002'),
  ('a6000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'failed', '[{"name":"poster.jpg"}]', null, null, 0, 0, 0, '66666666-6666-4666-8666-000000000002'),
  ('a6000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'imported', '[{"name":"x.pdf"}]', '{"tours":[]}', 'claude-sonnet-5-5', 10, 10, 0.001, '66666666-6666-4666-8666-000000000002'),
  ('a6000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'failed', '[{"name":"y.pdf"}]', null, null, 0, 0, 0, '66666666-6666-4666-8666-000000000001');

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

\set admin '''66666666-6666-4666-8666-000000000001'''
\set product '''66666666-6666-4666-8666-000000000002'''
\set sale '''66666666-6666-4666-8666-000000000003'''

-- Read
select from pg_temp.check_sql('1.1 product reads jobs', 'authenticated', :product, 'select id from ai_import_jobs', true);
select from pg_temp.check_sql('1.2 sale reads nothing', 'authenticated', :sale, 'select id from ai_import_jobs', false);
select from pg_temp.check_sql('1.3 anon reads nothing', 'anon', null, 'select id from ai_import_jobs', false);

-- Create
select from pg_temp.check_sql('2.1 product creates a job', 'authenticated', :product,
  $q$insert into ai_import_jobs (website_id, source_files) values ('00000000-0000-4000-8000-000000000003', '[]')$q$, true);
select from pg_temp.check_sql('2.2 sale cannot create', 'authenticated', :sale,
  $q$insert into ai_import_jobs (website_id, source_files) values ('00000000-0000-4000-8000-000000000003', '[]')$q$, false);
select pg_temp.check_after('2.3 a new job is always queued, by the caller, with no AI result', :product,
  $q$insert into ai_import_jobs (id, website_id, status, extraction, cost_usd, created_by) values ('a6000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000003', 'imported', '{"tours":[1]}', 5, '66666666-6666-4666-8666-000000000001')$q$,
  $q$select status = 'queued' and extraction is null and cost_usd = 0 and created_by = '66666666-6666-4666-8666-000000000002' from ai_import_jobs where id = 'a6000000-0000-4000-8000-000000000009'$q$);

-- Approve / reject
select from pg_temp.check_sql('3.1 product cannot import', 'authenticated', :product,
  $q$update ai_import_jobs set status = 'imported' where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('3.2 owner imports and is recorded as reviewer', :admin,
  $q$update ai_import_jobs set status = 'imported', imported_tour_ids = array['a6000000-0000-4000-8000-0000000000ff'::uuid] where id = 'a6000000-0000-4000-8000-000000000001'$q$,
  $q$select status = 'imported' and reviewed_by = '66666666-6666-4666-8666-000000000001' and reviewed_at is not null from ai_import_jobs where id = 'a6000000-0000-4000-8000-000000000001'$q$);
select from pg_temp.check_sql('3.3 owner rejects a ready job', 'authenticated', :admin,
  $q$update ai_import_jobs set status = 'rejected', review_note = 'Sai giá' where id = 'a6000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('3.4 imported job is closed', 'authenticated', :admin,
  $q$update ai_import_jobs set status = 'ready' where id = 'a6000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('3.5 cannot import a failed job', 'authenticated', :admin,
  $q$update ai_import_jobs set status = 'imported' where id = 'a6000000-0000-4000-8000-000000000002'$q$, false);

-- AI result is read-only for people
select from pg_temp.check_sql('4.1 owner cannot rewrite the AI extraction', 'authenticated', :admin,
  $q$update ai_import_jobs set extraction = '{"tours":[1]}' where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('4.2 nobody edits the cost', 'authenticated', :admin,
  $q$update ai_import_jobs set cost_usd = 0 where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('4.3 owner saves a corrected copy', 'authenticated', :admin,
  $q$update ai_import_jobs set reviewed_extraction = '{"tours":[]}', options = '{"markup":{"mode":"fixed","amount":150000}}' where id = 'a6000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('4.4 product cannot edit the draft', 'authenticated', :product,
  $q$update ai_import_jobs set reviewed_extraction = '{"tours":[]}' where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('4.5 cannot fake the reviewer', 'authenticated', :admin,
  $q$update ai_import_jobs set reviewed_by = '66666666-6666-4666-8666-000000000002' where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('4.6 nobody deletes history', 'authenticated', :admin,
  $q$delete from ai_import_jobs where id = 'a6000000-0000-4000-8000-000000000002'$q$, false);

-- Run again
select from pg_temp.check_sql('5.1 product re-runs own failed job', 'authenticated', :product,
  $q$update ai_import_jobs set status = 'queued' where id = 'a6000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('5.2 product cannot re-run someone else''s job', 'authenticated', :product,
  $q$update ai_import_jobs set status = 'queued' where id = 'a6000000-0000-4000-8000-000000000004'$q$, false);
select from pg_temp.check_sql('5.3 owner re-runs a ready job', 'authenticated', :admin,
  $q$update ai_import_jobs set status = 'queued' where id = 'a6000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('5.4 sale cannot touch jobs', 'authenticated', :sale,
  $q$update ai_import_jobs set status = 'queued' where id = 'a6000000-0000-4000-8000-000000000002'$q$, false);

-- Seeded permissions
insert into results select '6.1 PRODUCT has run only', bool_and(p.key = 'ai_import.run') and count(*) = 1, string_agg(p.key, ',')
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'PRODUCT' and p.key like 'ai_import.%';
-- (The test build re-applies policies/0007 after the seeds, which hands ADMIN every
-- permission; production does not re-run it, so there only SUPER_ADMIN and CEO approve.)
insert into results select '6.2 approvers: SUPER_ADMIN and CEO, no operational role', bool_and(r.key in ('SUPER_ADMIN', 'CEO', 'ADMIN')) and count(*) filter (where r.key in ('SUPER_ADMIN', 'CEO')) = 2, string_agg(r.key, ',' order by r.key)
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where p.key = 'ai_import.approve';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'ai_import: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'ai_import: OK'
