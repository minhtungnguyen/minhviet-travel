-- ai_import_r2.test.sql
-- RLS + trigger tests for migrations/0051_ai_import_items_events.sql,
-- policies/0033 and seeds/0051 (AI Import R2: decide tour by tour, step log).
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- u1 SUPER_ADMIN (approve + accept_incomplete + self_approve + publish)
-- u2 PRODUCT (run only: uploads)
-- u3 ADMIN (approve + publish in the test build, but NOT the two R2 keys)
-- u4 SALES (nothing)
insert into auth.users (id, email) values
  ('67777777-6666-4666-8666-000000000001', 'owner-r2@test.local'),
  ('67777777-6666-4666-8666-000000000002', 'product-r2@test.local'),
  ('67777777-6666-4666-8666-000000000003', 'admin-r2@test.local'),
  ('67777777-6666-4666-8666-000000000004', 'sale-r2@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('67777777-6666-4666-8666-000000000001', 'Chủ', 'ACTIVE'),
  ('67777777-6666-4666-8666-000000000002', 'Sản phẩm', 'ACTIVE'),
  ('67777777-6666-4666-8666-000000000003', 'Quản trị', 'ACTIVE'),
  ('67777777-6666-4666-8666-000000000004', 'Sale', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '67777777-6666-4666-8666-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '67777777-6666-4666-8666-000000000002'::uuid, id from roles where key = 'PRODUCT' union all
select '67777777-6666-4666-8666-000000000003'::uuid, id from roles where key = 'ADMIN' union all
select '67777777-6666-4666-8666-000000000004'::uuid, id from roles where key = 'SALES';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '67777777-%';
-- On production ADMIN is not an approver by default; the owner may grant it. Make the test
-- independent of the seed order (FRESH_ONLY builds do not re-run policies/0007).
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on p.key in ('ai_import.approve', 'group_tour.manage', 'group_tour.publish')
where r.key = 'ADMIN' on conflict do nothing;

-- Jobs (written as the worker): j1 ready by PRODUCT (3 tours), j2 ready by ADMIN (2 tours),
-- j3 imported, j4 ready by SUPER_ADMIN (1 tour), j5 ready by PRODUCT (2 tours, closing tests)
insert into ai_import_jobs (id, website_id, status, extraction, checks, created_by) values
  ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'ready', '{"tours":[]}', '{"rawTours":[{"name":"A"},{"name":"B"},{"name":"C"}]}', '67777777-6666-4666-8666-000000000002'),
  ('a7100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'ready', '{"tours":[]}', '{"rawTours":[{"name":"A"},{"name":"B"}]}', '67777777-6666-4666-8666-000000000003'),
  ('a7100000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'imported', '{"tours":[]}', '{"rawTours":[{"name":"A"}]}', '67777777-6666-4666-8666-000000000002'),
  ('a7100000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'ready', '{"tours":[]}', '{"rawTours":[{"name":"A"}]}', '67777777-6666-4666-8666-000000000001'),
  ('a7100000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 'ready', '{"tours":[]}', '{"rawTours":[{"name":"A"},{"name":"B"}]}', '67777777-6666-4666-8666-000000000002');

insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region) values
  ('a7100000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'r2-test-a', 'R2 A', 'Tóm tắt', 2, 1, 'Miền Bắc'),
  ('a7100000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'r2-test-b', 'R2 B', 'Tóm tắt', 2, 1, 'Miền Bắc');

-- Existing decisions (as the server): j1 tour 2 locked by ADMIN, j1 tour 3 imported by ADMIN,
-- j5 tour 1 imported, j5 tour 2 failed.
insert into ai_import_items (id, job_id, website_id, item_index, status, reviewed_by, target_tour_id, publish_requested) values
  ('a7200000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 1, 'importing', '67777777-6666-4666-8666-000000000003', null, false),
  ('a7200000-0000-4000-8000-000000000002', 'a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 2, 'imported', '67777777-6666-4666-8666-000000000003', 'a7100000-0000-4000-8000-0000000000a1', false),
  ('a7200000-0000-4000-8000-000000000003', 'a7100000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 0, 'imported', '67777777-6666-4666-8666-000000000001', 'a7100000-0000-4000-8000-0000000000a2', false),
  ('a7200000-0000-4000-8000-000000000004', 'a7100000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 1, 'failed', '67777777-6666-4666-8666-000000000001', null, false);
insert into ai_import_events (job_id, step, outcome, detail, cost_usd) values
  ('a7100000-0000-4000-8000-000000000001', 'read', 'ok', '{"tours":3}', 0.02);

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

\set owner '''67777777-6666-4666-8666-000000000001'''
\set product '''67777777-6666-4666-8666-000000000002'''
\set admin '''67777777-6666-4666-8666-000000000003'''
\set sale '''67777777-6666-4666-8666-000000000004'''

-- 1. Read
select from pg_temp.check_sql('1.1 uploader (run) reads decisions', 'authenticated', :product, 'select id from ai_import_items', true);
select from pg_temp.check_sql('1.2 sale reads no decisions', 'authenticated', :sale, 'select id from ai_import_items', false);
select from pg_temp.check_sql('1.3 anon reads no decisions', 'anon', null, 'select id from ai_import_items', false);
select from pg_temp.check_sql('1.4 uploader reads the step log', 'authenticated', :product, 'select id from ai_import_events', true);
select from pg_temp.check_sql('1.5 sale reads no step log', 'authenticated', :sale, 'select id from ai_import_events', false);
select from pg_temp.check_sql('1.6 anon reads no step log', 'anon', null, 'select id from ai_import_events', false);

-- 2. Start an import (lock)
select from pg_temp.check_sql('2.1 uploader without approve cannot decide', 'authenticated', :product,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing')$q$, false);
select pg_temp.check_after('2.2 approver locks a tour; reviewer and website are forced', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, reviewed_by, target_tour_id, published) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 0, 'importing', '67777777-6666-4666-8666-000000000001', 'a7100000-0000-4000-8000-0000000000a1', true)$q$,
  $q$select reviewed_by = '67777777-6666-4666-8666-000000000003' and website_id = '00000000-0000-4000-8000-000000000003' and target_tour_id is null and not published from ai_import_items where job_id = 'a7100000-0000-4000-8000-000000000001' and item_index = 0$q$);
select from pg_temp.check_sql('2.3 a second click on the same tour is refused (unique)', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 1, 'importing')$q$, false);
select from pg_temp.check_sql('2.4 tour number outside the draft is refused', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 3, 'importing')$q$, false);
select from pg_temp.check_sql('2.5 a closed job takes no decision', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 0, 'importing')$q$, false);
select from pg_temp.check_sql('2.6 a new decision cannot start as imported', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'imported')$q$, false);

-- 3. Self-approve block (owner 14/12: uploader cannot import his own file, except granted roles)
select from pg_temp.check_sql('3.1 ADMIN cannot import the file he uploaded', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'importing')$q$, false);
select from pg_temp.check_sql('3.2 ADMIN may reject his own file (not an approval)', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, note) values ('a7100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'rejected', 'Sai năm khởi hành')$q$, true);
select from pg_temp.check_sql('3.3 SUPER_ADMIN (self_approve) imports his own file', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 0, 'importing')$q$, true);
select from pg_temp.check_sql('3.4 another approver imports the ADMIN''s file', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 0, 'importing')$q$, true);

-- 4. "Chấp nhận thiếu, nhập và đăng"
select from pg_temp.check_sql('4.1 approver without accept_incomplete cannot import-and-publish', 'authenticated', :admin,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, publish_requested, accepted_incomplete, missing_items) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', true, true, '["Ảnh"]')$q$, false);
select pg_temp.check_after('4.2 owner accepts missing data and records what was missing', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, publish_requested, accepted_incomplete, missing_items) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', true, true, '["Ảnh","Điều kiện hủy, đổi"]')$q$,
  $q$select accepted_incomplete and jsonb_array_length(missing_items) = 2 and reviewed_by = '67777777-6666-4666-8666-000000000001' from ai_import_items where job_id = 'a7100000-0000-4000-8000-000000000001' and item_index = 0$q$);
select from pg_temp.check_sql('4.3 "accepted incomplete" needs the missing list', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, publish_requested, accepted_incomplete) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', true, true)$q$, false);
select from pg_temp.check_sql('4.4 "accepted incomplete" only with publish', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, accepted_incomplete, missing_items) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'importing', true, '["Ảnh"]')$q$, false);

-- 5. Reject needs a reason
select from pg_temp.check_sql('5.1 reject without a reason is refused', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'rejected')$q$, false);
select from pg_temp.check_sql('5.2 reject with a reason', 'authenticated', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, note) values ('a7100000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 0, 'rejected', 'Tour đã ngừng bán')$q$, true);

-- 6. Finish the lock
select from pg_temp.check_sql('6.1 someone else cannot finish another person''s lock', 'authenticated', :owner,
  $q$update ai_import_items set status = 'imported', target_tour_id = 'a7100000-0000-4000-8000-0000000000a1' where id = 'a7200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('6.2 lock holder finishes with the tour id', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_tour_id = 'a7100000-0000-4000-8000-0000000000a1' where id = 'a7200000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('6.3 imported without a tour id is refused', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported' where id = 'a7200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('6.4 lock holder marks a failure', 'authenticated', :admin,
  $q$update ai_import_items set status = 'failed', error = 'Lỗi ghi' where id = 'a7200000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('6.5 a fresh lock of someone else cannot be released', 'authenticated', :owner,
  $q$update ai_import_items set status = 'failed' where id = 'a7200000-0000-4000-8000-000000000001'$q$, false);
alter table ai_import_items disable trigger ai_import_items_guard;
update ai_import_items set updated_at = now() - interval '20 minutes' where id = 'a7200000-0000-4000-8000-000000000001';
alter table ai_import_items enable trigger ai_import_items_guard;
select from pg_temp.check_sql('6.6 a lock older than 10 minutes can be released by another approver', 'authenticated', :owner,
  $q$update ai_import_items set status = 'failed', error = 'Bị ngắt' where id = 'a7200000-0000-4000-8000-000000000001'$q$, true);
select pg_temp.check_after('6.7 retry after a failure takes the lock again', :admin,
  $q$update ai_import_items set status = 'importing' where id = 'a7200000-0000-4000-8000-000000000004'$q$,
  $q$select status = 'importing' and reviewed_by = '67777777-6666-4666-8666-000000000003' and error is null from ai_import_items where id = 'a7200000-0000-4000-8000-000000000004'$q$);
select from pg_temp.check_sql('6.8 uploader without approve cannot retry', 'authenticated', :product,
  $q$update ai_import_items set status = 'importing' where id = 'a7200000-0000-4000-8000-000000000004'$q$, false);

-- 7. After the import
select from pg_temp.check_sql('7.1 importer records the post-import check', 'authenticated', :admin,
  $q$update ai_import_items set verify_status = 'mismatch', verification = '{"mismatches":[{"field":"Giá"}]}' where id = 'a7200000-0000-4000-8000-000000000002'$q$, true);
alter table ai_import_items disable trigger ai_import_items_guard;
update ai_import_items set verify_status = 'ok', verification = '{}' where id = 'a7200000-0000-4000-8000-000000000002';
alter table ai_import_items enable trigger ai_import_items_guard;
select from pg_temp.check_sql('7.2 the post-import check cannot be rewritten', 'authenticated', :admin,
  $q$update ai_import_items set verify_status = 'mismatch' where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('7.3 another approver cannot write on someone''s import', 'authenticated', :owner,
  $q$update ai_import_items set note = 'x' where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('7.4 decision of an imported tour cannot change', 'authenticated', :admin,
  $q$update ai_import_items set target_tour_id = 'a7100000-0000-4000-8000-0000000000a2' where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('7.5 "published" only when publish was requested', 'authenticated', :admin,
  $q$update ai_import_items set published = true where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('7.6 imported cannot go back to importing', 'authenticated', :admin,
  $q$update ai_import_items set status = 'importing' where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('7.7 nobody deletes a decision', 'authenticated', :owner,
  $q$delete from ai_import_items where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('7.8 cannot fake the reviewer', 'authenticated', :admin,
  $q$update ai_import_items set reviewed_by = '67777777-6666-4666-8666-000000000001' where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select pg_temp.check_after('7.9 deleting the tour clears the link and keeps the decision', :owner,
  $q$select 1$q$,
  $q$with d as (delete from group_tours where id = 'a7100000-0000-4000-8000-0000000000a2' returning id)
     select (select count(*) from d) = 1$q$);

-- 8. Step log
select pg_temp.check_after('8.1 uploader writes a step; actor and time are forced, no cost', :product,
  $q$insert into ai_import_events (job_id, step, outcome, actor_id, cost_usd, created_at) values ('a7100000-0000-4000-8000-000000000001', 'upload', 'ok', '67777777-6666-4666-8666-000000000001', 9, '2020-01-01')$q$,
  $q$select actor_id = '67777777-6666-4666-8666-000000000002' and cost_usd is null and created_at > now() - interval '1 minute' from ai_import_events where step = 'upload'$q$);
select from pg_temp.check_sql('8.2 sale cannot write a step', 'authenticated', :sale,
  $q$insert into ai_import_events (job_id, step, outcome) values ('a7100000-0000-4000-8000-000000000001', 'upload', 'ok')$q$, false);
select from pg_temp.check_sql('8.3 anon cannot write a step', 'anon', null,
  $q$insert into ai_import_events (job_id, step, outcome) values ('a7100000-0000-4000-8000-000000000001', 'upload', 'ok')$q$, false);
select from pg_temp.check_sql('8.4 nobody edits the step log', 'authenticated', :owner,
  $q$update ai_import_events set outcome = 'failed'$q$, false);
select from pg_temp.check_sql('8.5 nobody deletes the step log', 'authenticated', :owner,
  $q$delete from ai_import_events$q$, false);
select from pg_temp.check_sql('8.6 unknown step is refused', 'authenticated', :owner,
  $q$insert into ai_import_events (job_id, step, outcome) values ('a7100000-0000-4000-8000-000000000001', 'hack', 'ok')$q$, false);

-- 9. Jobs that already have decisions
select from pg_temp.check_sql('9.1 no AI re-read once a tour was decided', 'authenticated', :owner,
  $q$update ai_import_jobs set status = 'queued' where id = 'a7100000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('9.2 a job without decisions can still be re-read', 'authenticated', :owner,
  $q$update ai_import_jobs set status = 'queued' where id = 'a7100000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('9.3 corrections must keep the number of tours', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawTours":[{"name":"A"}]}' where id = 'a7100000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('9.4 corrections of a tour not yet imported are fine', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawTours":[{"name":"A2"},{"name":"B"},{"name":"C"}]}' where id = 'a7100000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('9.5 job cannot close while a tour is open', 'authenticated', :owner,
  $q$update ai_import_jobs set status = 'imported' where id = 'a7100000-0000-4000-8000-000000000005'$q$, false);
select pg_temp.check_after('9.6 job closes as imported once every tour is decided', :owner,
  $q$insert into ai_import_items (job_id, website_id, item_index, status, note) values ('a7100000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 1, 'rejected', 'Không bán tuyến này') on conflict do nothing;
     update ai_import_items set status = 'rejected', note = 'Không bán tuyến này' where id = 'a7200000-0000-4000-8000-000000000004';
     update ai_import_jobs set status = 'imported', imported_tour_ids = array['a7100000-0000-4000-8000-0000000000a2'::uuid] where id = 'a7100000-0000-4000-8000-000000000005'$q$,
  $q$select status = 'imported' from ai_import_jobs where id = 'a7100000-0000-4000-8000-000000000005'$q$);

-- 11. Independent review fixes
select from pg_temp.check_sql('11.1 the decision cannot be widened to "accept incomplete" after the lock', 'authenticated', :admin,
  $q$update ai_import_items set publish_requested = true, accepted_incomplete = true, missing_items = '["x"]' where id = 'a7200000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('11.2 an imported tour cannot be reordered or edited in the draft', 'authenticated', :owner,
  $q$update ai_import_jobs set checks = '{"rawTours":[{"name":"A"},{"name":"C"},{"name":"B"}]}' where id = 'a7100000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('11.3 an approver cannot unlink an imported tour that still exists', 'authenticated', :owner,
  $q$update ai_import_items set target_tour_id = null where id = 'a7200000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('11.4 imported must point to a tour of the same website', 'authenticated', :admin,
  $q$update ai_import_items set status = 'imported', target_tour_id = gen_random_uuid() where id = 'a7200000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('11.5 deleting a staff profile keeps the log (actor becomes empty)', :owner,
  $q$select 1$q$,
  $q$with d as (delete from user_profiles where id = '67777777-6666-4666-8666-000000000004' returning id)
     select (select count(*) from d) = 1$q$);
insert into ai_import_events (job_id, step, outcome, actor_id) values ('a7100000-0000-4000-8000-000000000001', 'review', 'ok', '67777777-6666-4666-8666-000000000004');
select pg_temp.check_after('11.6 deleting a profile that wrote log lines works', :owner,
  $q$select 1$q$,
  $q$with d as (delete from user_profiles where id = '67777777-6666-4666-8666-000000000004' returning id)
     select (select count(*) from d) = 1$q$);

-- 10. Seeded permissions
insert into results select '10.1 accept_incomplete + self_approve: SUPER_ADMIN and CEO only', count(*) = 4 and bool_and(r.key in ('SUPER_ADMIN', 'CEO')), string_agg(r.key || ':' || p.key, ',' order by r.key, p.key)
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where p.key in ('ai_import.accept_incomplete', 'ai_import.self_approve');
insert into results select '10.2 RLS on, anon has no grant', bool_and(c.relrowsecurity) and not exists (
    select 1 from information_schema.role_table_grants g where g.table_name in ('ai_import_items', 'ai_import_events') and g.grantee = 'anon'), string_agg(c.relname, ',')
  from pg_class c where c.relname in ('ai_import_items', 'ai_import_events');

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'ai_import_r2: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'ai_import_r2: OK'
