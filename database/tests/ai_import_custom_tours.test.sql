-- ai_import_custom_tours.test.sql
-- Trigger / constraint tests for migrations/0079_ai_import_custom_tours.sql
-- (AI Import for Tour thiết kế riêng). Tours and hotels are covered again by
-- ai_import_r2.test.sql and ai_import_hotels.test.sql on the same build.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- u1 SUPER_ADMIN (approve + self_approve), u2 PRODUCT (run only), u3 ADMIN (approve, test grant)
insert into auth.users (id, email) values
  ('79888888-6666-4666-8666-000000000001', 'owner-ct@test.local'),
  ('79888888-6666-4666-8666-000000000002', 'product-ct@test.local'),
  ('79888888-6666-4666-8666-000000000003', 'admin-ct@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('79888888-6666-4666-8666-000000000001', 'Chủ', 'ACTIVE'),
  ('79888888-6666-4666-8666-000000000002', 'Sản phẩm', 'ACTIVE'),
  ('79888888-6666-4666-8666-000000000003', 'Quản trị', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '79888888-6666-4666-8666-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '79888888-6666-4666-8666-000000000002'::uuid, id from roles where key = 'PRODUCT' union all
select '79888888-6666-4666-8666-000000000003'::uuid, id from roles where key = 'ADMIN';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '79888888-%';
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on p.key = 'ai_import.approve' where r.key = 'ADMIN' on conflict do nothing;

insert into custom_tour_programs (id, website_id, slug, draft) values
  ('79000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000003', 'ct-thu-1', (select draft from custom_tour_programs limit 1)),
  ('79000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000003', 'ct-thu-2', (select draft from custom_tour_programs limit 1));
insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region) values
  ('79000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'ct-test-tour', 'Tour thử', 'Tóm tắt', 2, 1, 'Miền Bắc');

-- c1: programmes read for PRODUCT (2), c2: a tour job
insert into ai_import_jobs (id, website_id, product_type, status, checks, created_by) values
  ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'custom_tour', 'ready', '{"rawItems":[{"n":"A"},{"n":"B"}]}', '79888888-6666-4666-8666-000000000002'),
  ('79100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'group_tour', 'ready', '{"rawTours":[{"name":"T"}]}', '79888888-6666-4666-8666-000000000002');
-- programme 2 is being imported by ADMIN
insert into ai_import_items (id, job_id, website_id, item_index, status, reviewed_by, write_mode) values
  ('79200000-0000-4000-8000-000000000001', '79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 1, 'importing', '79888888-6666-4666-8666-000000000003', 'create_draft');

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

\set owner '\'79888888-6666-4666-8666-000000000001\''
\set product '\'79888888-6666-4666-8666-000000000002\''
\set admin '\'79888888-6666-4666-8666-000000000003\''

-- 1. Who, and which programme
select from pg_temp.check_sql('1.1 approver locks a programme', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft')$q$, true);
select from pg_temp.check_sql('1.2 uploader without approve cannot', 'authenticated', :product,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft')$q$, false);
select from pg_temp.check_sql('1.3 a programme that is not in the draft', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 2, 'importing')$q$, false);
select from pg_temp.check_sql('1.4 reject with a reason', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, note) values ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'rejected', 'Trùng chương trình')$q$, true);

-- 2. Drafts only
select from pg_temp.check_sql('2.1 never "nhập và đăng"', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode, publish_requested) values ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft', true)$q$, false);
select from pg_temp.check_sql('2.2 no filling of an existing one', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'fill_existing')$q$, false);

-- 3. Finishing
select from pg_temp.check_sql('3.1 imported needs the programme', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported' where id = '79200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('3.2 imported with the programme and its check', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_program_id = '79000000-0000-4000-8000-0000000000a1', verify_status = 'ok', verification = '{"ok":true}' where id = '79200000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('3.3 cannot point to a tour', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_program_id = '79000000-0000-4000-8000-0000000000a1', target_tour_id = '79000000-0000-4000-8000-0000000000b1' where id = '79200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('3.4 someone else cannot finish it', 'authenticated', :owner,
  $q$update ai_import_items set status = 'imported', target_program_id = '79000000-0000-4000-8000-0000000000a1' where id = '79200000-0000-4000-8000-000000000001'$q$, false);

-- 4. Tour jobs never point to a programme
select from pg_temp.check_sql('4.1 tour lock still works', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('79100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft')$q$, true);
select from pg_temp.check_sql('4.2 two targets at once are refused', 'postgres', null,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, target_tour_id, target_program_id) values ('79100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'imported', '79000000-0000-4000-8000-0000000000b1', '79000000-0000-4000-8000-0000000000a1')$q$, false);

-- 5. The job, and a programme deleted later
insert into ai_import_items (job_id, website_id, item_index, status, reviewed_by, write_mode, target_program_id) values
  ('79100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'imported', '79888888-6666-4666-8666-000000000001', 'create_draft', '79000000-0000-4000-8000-0000000000a2');
select from pg_temp.check_sql('5.1 the imported programme cannot be edited in the draft', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawItems":[{"n":"A2"},{"n":"B"}]}' where id = '79100000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('5.2 job cannot close while one is open', 'authenticated', :owner,
  $q$update ai_import_jobs set status = 'imported' where id = '79100000-0000-4000-8000-000000000001'$q$, false);
delete from custom_tour_programs where id = '79000000-0000-4000-8000-0000000000a2';
insert into results select '5.3 deleting the programme empties the link, the decision stays', target_program_id is null and status = 'imported', coalesce(target_program_id::text, 'null')
  from ai_import_items where job_id = '79100000-0000-4000-8000-000000000001' and item_index = 0;

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'ai_import_custom_tours: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'ai_import_custom_tours: OK'
