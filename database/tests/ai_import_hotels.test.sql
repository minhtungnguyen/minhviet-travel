-- ai_import_hotels.test.sql
-- Trigger / constraint tests for migrations/0055_ai_import_hotels.sql
-- (AI Import for Khách sạn & Resort). Tour behaviour is covered again by
-- ai_import_r2.test.sql, which runs on the same build.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- u1 SUPER_ADMIN (approve + self_approve), u2 PRODUCT (run only), u3 ADMIN (approve, test grant)
insert into auth.users (id, email) values
  ('68888888-6666-4666-8666-000000000001', 'owner-ks@test.local'),
  ('68888888-6666-4666-8666-000000000002', 'product-ks@test.local'),
  ('68888888-6666-4666-8666-000000000003', 'admin-ks@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('68888888-6666-4666-8666-000000000001', 'Chủ', 'ACTIVE'),
  ('68888888-6666-4666-8666-000000000002', 'Sản phẩm', 'ACTIVE'),
  ('68888888-6666-4666-8666-000000000003', 'Quản trị', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '68888888-6666-4666-8666-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '68888888-6666-4666-8666-000000000002'::uuid, id from roles where key = 'PRODUCT' union all
select '68888888-6666-4666-8666-000000000003'::uuid, id from roles where key = 'ADMIN';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '68888888-%';
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on p.key in ('ai_import.approve', 'group_tour.manage', 'group_tour.publish')
where r.key = 'ADMIN' on conflict do nothing;

insert into showroom_areas (id, website_id, kind, slug, name, region) values
  ('68000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000003', 'HOTEL', 'vung-ks-test', 'Vùng thử', 'Miền Bắc'),
  ('68000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-000000000003', 'CRUISE', 'vinh-ks-test', 'Vịnh thử', 'Miền Bắc');
insert into showroom_items (id, website_id, kind, area_id, slug, name, summary, status) values
  ('68000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000003', 'HOTEL', '68000000-0000-4000-8000-0000000000e1', 'ks-thu-1', 'KS thử 1', 'Tóm tắt', 'DRAFT'),
  ('68000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000003', 'HOTEL', '68000000-0000-4000-8000-0000000000e1', 'ks-thu-2', 'KS thử 2', 'Tóm tắt', 'PUBLISHED'),
  ('68000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000003', 'CRUISE', '68000000-0000-4000-8000-0000000000e2', 'dt-thu-1', 'DT thử 1', 'Tóm tắt', 'DRAFT');
insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region) values
  ('68000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'ks-test-tour', 'Tour thử', 'Tóm tắt', 2, 1, 'Miền Bắc');

-- Jobs (as the worker): k1 hotel ready by PRODUCT (2 hotels), k2 tour ready by PRODUCT (1 tour), k3 hotel ready by PRODUCT (1 hotel)
insert into ai_import_jobs (id, website_id, product_type, status, checks, created_by) values
  ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'hotel', 'ready', '{"rawItems":[{"name":"A"},{"name":"B"}]}', '68888888-6666-4666-8666-000000000002'),
  ('68100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'group_tour', 'ready', '{"rawTours":[{"name":"T"}]}', '68888888-6666-4666-8666-000000000002'),
  ('68100000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'hotel', 'ready', '{"rawItems":[{"name":"C"}]}', '68888888-6666-4666-8666-000000000002');
-- k3 hotel 1 locked by ADMIN as a new draft
insert into ai_import_items (id, job_id, website_id, item_index, status, reviewed_by, write_mode) values
  ('68200000-0000-4000-8000-000000000001', '68100000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 0, 'importing', '68888888-6666-4666-8666-000000000003', 'create_draft');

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

\set owner '''68888888-6666-4666-8666-000000000001'''
\set product '''68888888-6666-4666-8666-000000000002'''
\set admin '''68888888-6666-4666-8666-000000000003'''

-- 1. Job type
select from pg_temp.check_sql('1.1 uploader creates a hotel job', 'authenticated', :product,
  $q$insert into ai_import_jobs (website_id, product_type) values ('00000000-0000-4000-8000-000000000003', 'hotel')$q$, true);
select from pg_temp.check_sql('1.2 unknown product type is refused', 'authenticated', :product,
  $q$insert into ai_import_jobs (website_id, product_type) values ('00000000-0000-4000-8000-000000000003', 'visa')$q$, false);
select from pg_temp.check_sql('1.3 product type cannot be changed afterwards', 'authenticated', :owner,
  $q$update ai_import_jobs set product_type = 'group_tour' where id = '68100000-0000-4000-8000-000000000001'$q$, false);

-- 2. Hotel decisions are counted in rawItems
select from pg_temp.check_sql('2.1 approver locks hotel 2 of 2 (new draft)', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 1, 'importing', 'create_draft')$q$, true);
select from pg_temp.check_sql('2.2 hotel number outside rawItems is refused', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 2, 'importing', 'create_draft')$q$, false);
select from pg_temp.check_sql('2.3 uploader cannot import his own hotel file', 'authenticated', :product,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft')$q$, false);
select from pg_temp.check_sql('2.4 tour write modes are refused for hotels', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'draft_beside_published')$q$, false);
select from pg_temp.check_sql('2.5 a hotel is never "import and publish"', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode, publish_requested) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft', true)$q$, false);
select pg_temp.check_after('2.6 fill an existing hotel keeps its id on the lock', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode, target_showroom_item_id) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'fill_existing', '68000000-0000-4000-8000-0000000000b2')$q$,
  $q$select target_showroom_item_id = '68000000-0000-4000-8000-0000000000b2' from ai_import_items where job_id = '68100000-0000-4000-8000-000000000001' and item_index = 0$q$);
select from pg_temp.check_sql('2.7 fill_existing without a hotel is refused', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'fill_existing')$q$, false);
select from pg_temp.check_sql('2.8 fill_existing pointing to a cruise is refused', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode, target_showroom_item_id) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'fill_existing', '68000000-0000-4000-8000-0000000000c1')$q$, false);
select pg_temp.check_after('2.9 a new-draft lock cannot carry a hotel id', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode, target_showroom_item_id) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft', '68000000-0000-4000-8000-0000000000b1')$q$,
  $q$select target_showroom_item_id is null from ai_import_items where job_id = '68100000-0000-4000-8000-000000000001' and item_index = 0$q$);
select from pg_temp.check_sql('2.10 hotel rejected with a reason', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, note) values ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'rejected', 'File giá đã hết hạn')$q$, true);

-- 3. Finishing the lock
select from pg_temp.check_sql('3.1 imported with the new hotel id', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_showroom_item_id = '68000000-0000-4000-8000-0000000000b1' where id = '68200000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('3.2 imported without a hotel id is refused', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported' where id = '68200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('3.3 imported pointing to a cruise is refused', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_showroom_item_id = '68000000-0000-4000-8000-0000000000c1' where id = '68200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('3.4 a hotel decision cannot point to a tour', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_tour_id = '68000000-0000-4000-8000-0000000000a1' where id = '68200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('3.5 someone else cannot finish the lock', 'authenticated', :owner,
  $q$update ai_import_items set status = 'imported', target_showroom_item_id = '68000000-0000-4000-8000-0000000000b1' where id = '68200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('3.6 "published" is never set on a hotel decision', 'authenticated', :admin,
  $q$update ai_import_items set published = true where id = '68200000-0000-4000-8000-000000000001'$q$, false);

-- 4. Tours keep their rules
select from pg_temp.check_sql('4.1 tour decision cannot point to a hotel', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, target_showroom_item_id, write_mode) values ('68100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'importing', '68000000-0000-4000-8000-0000000000b1', 'fill_existing')$q$, false);
select from pg_temp.check_sql('4.2 tour lock still works', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, write_mode) values ('68100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'importing', 'create_draft')$q$, true);
select from pg_temp.check_sql('4.3 both targets at once is refused (constraint)', 'postgres', null,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, target_tour_id, target_showroom_item_id) values ('68100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'imported', '68000000-0000-4000-8000-0000000000a1', '68000000-0000-4000-8000-0000000000b1')$q$, false);

-- 5. Job edits once a hotel was decided
insert into ai_import_items (job_id, website_id, item_index, status, reviewed_by, write_mode, target_showroom_item_id) values
  ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'imported', '68888888-6666-4666-8666-000000000001', 'fill_existing', '68000000-0000-4000-8000-0000000000b2');
select from pg_temp.check_sql('5.1 the imported hotel cannot be edited in the draft', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawItems":[{"name":"A2"},{"name":"B"}]}' where id = '68100000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('5.2 a hotel not imported yet can be edited', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawItems":[{"name":"A"},{"name":"B2"}]}' where id = '68100000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('5.3 the number of hotels cannot change', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawItems":[{"name":"A"}]}' where id = '68100000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('5.4 job cannot close while a hotel is undecided', 'authenticated', :owner,
  $q$update ai_import_jobs set status = 'imported' where id = '68100000-0000-4000-8000-000000000001'$q$, false);
insert into ai_import_items (job_id, website_id, item_index, status, reviewed_by, note) values
  ('68100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 1, 'rejected', '68888888-6666-4666-8666-000000000001', 'Trùng khách sạn');
select from pg_temp.check_sql('5.5 job closes once every hotel is decided', 'authenticated', :owner,
  $q$update ai_import_jobs set status = 'imported', imported_tour_ids = '{68000000-0000-4000-8000-0000000000b2}' where id = '68100000-0000-4000-8000-000000000001'$q$, true);

-- 6. Deleting a hotel keeps the decision (FK set null)
delete from showroom_items where id = '68000000-0000-4000-8000-0000000000b2';
insert into results select '6.1 deleting the hotel empties the link, the decision stays', target_showroom_item_id is null and status = 'imported', coalesce(target_showroom_item_id::text, 'null')
  from ai_import_items where job_id = '68100000-0000-4000-8000-000000000001' and item_index = 0;

insert into results select '7.1 item count helper is not callable by anon', not has_function_privilege('anon', 'ai_import_job_item_count(text, jsonb)', 'execute'), 'anon';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'ai_import_hotels: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'ai_import_hotels: OK'
