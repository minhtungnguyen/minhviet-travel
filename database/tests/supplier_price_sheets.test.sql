-- supplier_price_sheets.test.sql
-- Tests for migrations/0071, policies/0051. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('71717171-0000-4000-8000-000000000001', 'ketoan@test.local'),
  ('71717171-0000-4000-8000-000000000002', 'marketing@test.local'),
  ('71717171-0000-4000-8000-000000000003', 'admin@test.local'),
  ('71717171-0000-4000-8000-000000000004', 'sale@test.local'),
  ('71717171-0000-4000-8000-000000000005', 'sanpham@test.local'),
  ('71717171-0000-4000-8000-000000000006', 'giamdoc@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '71717171-%';
insert into user_roles (user_profile_id, role_id)
select v.id::uuid, r.id from (values
  ('71717171-0000-4000-8000-000000000001', 'ACCOUNTANT'),
  ('71717171-0000-4000-8000-000000000002', 'MARKETING'),
  ('71717171-0000-4000-8000-000000000003', 'ADMIN'),
  ('71717171-0000-4000-8000-000000000004', 'SALES'),
  ('71717171-0000-4000-8000-000000000005', 'PRODUCT'),
  ('71717171-0000-4000-8000-000000000006', 'CEO')) v(id, role_key)
join roles r on r.key = v.role_key;
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '71717171-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated, service_role;

-- Runs one statement as a person, then undoes it. ok = it worked and touched at least one row.
create or replace function pg_temp.check_sql(label text, role_name text, who int, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', case when who is null then '' else '71717171-0000-4000-8000-00000000000' || who end, true);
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
create or replace function pg_temp.is(label text, got text, want text)
returns void language sql as $$ insert into results values (label, got is not distinct from want, coalesce(got, 'null')) $$;

\set site '''00000000-0000-4000-8000-000000000003'''
\set sup '''71000000-0000-4000-8000-000000000001'''

-- Data (as postgres) -------------------------------------------------------------
insert into suppliers (id, website_id, code, full_name, service_types) values (:sup, :site, 'GIB', 'Công ty Giả lập', array['GROUP_TOUR']);
insert into supplier_price_sheets (id, website_id, supplier_id, category_key, sheet_id, programs, checked_at) values
  ('72000000-0000-4000-8000-000000000001', :site, :sup, 'GROUP_TOUR', 'FAKE_sheet_id_00000000001', '[]', now());
insert into supplier_price_sheet_changes (website_id, price_sheet_id, changes) values (:site, '72000000-0000-4000-8000-000000000001', '[]');
insert into supplier_schedule_reminders (website_id, item_key, last_date, days) values (:site, 'tour:1', '2027-01-01', 45);

-- Who sees -------------------------------------------------------------------------
select from pg_temp.check_sql('ACCOUNTANT reads sheets', 'authenticated', 1, $$select 1 from supplier_price_sheets$$, true);
select from pg_temp.check_sql('CEO reads sheets', 'authenticated', 6, $$select 1 from supplier_price_sheets$$, true);
select from pg_temp.check_sql('ACCOUNTANT reads changes', 'authenticated', 1, $$select 1 from supplier_price_sheet_changes$$, true);
select from pg_temp.check_sql('MARKETING sees no sheet', 'authenticated', 2, $$select 1 from supplier_price_sheets$$, false);
select from pg_temp.check_sql('ADMIN sees no sheet (cost price)', 'authenticated', 3, $$select 1 from supplier_price_sheets$$, false);
select from pg_temp.check_sql('SALES sees no sheet', 'authenticated', 4, $$select 1 from supplier_price_sheets$$, false);
select from pg_temp.check_sql('PRODUCT sees no sheet', 'authenticated', 5, $$select 1 from supplier_price_sheets$$, false);
select from pg_temp.check_sql('SALES sees no change', 'authenticated', 4, $$select 1 from supplier_price_sheet_changes$$, false);
select from pg_temp.check_sql('anon: sheets', 'anon', null, $$select 1 from supplier_price_sheets$$, false);
select from pg_temp.check_sql('anon: changes', 'anon', null, $$select 1 from supplier_price_sheet_changes$$, false);
select from pg_temp.check_sql('reminders are for the server only', 'authenticated', 6, $$select 1 from supplier_schedule_reminders$$, false);

-- Who edits, and what ------------------------------------------------------------------
select from pg_temp.check_sql('ACCOUNTANT adds a sheet', 'authenticated', 1,
  $$insert into supplier_price_sheets (website_id, supplier_id, category_key, sheet_id, enabled, remind_days) values ('00000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000001', 'GROUP_TOUR', 'FAKE_sheet_id_00000000002', true, 45)$$, true);
select from pg_temp.check_sql('PRODUCT cannot add a sheet', 'authenticated', 5,
  $$insert into supplier_price_sheets (website_id, supplier_id, category_key, sheet_id) values ('00000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000001', 'GROUP_TOUR', 'FAKE_sheet_id_00000000002')$$, false);
select from pg_temp.check_sql('same link twice refused', 'authenticated', 1,
  $$insert into supplier_price_sheets (website_id, supplier_id, category_key, sheet_id) values ('00000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000001', 'GROUP_TOUR', 'FAKE_sheet_id_00000000001')$$, false);
select from pg_temp.check_sql('unknown group refused', 'authenticated', 1,
  $$insert into supplier_price_sheets (website_id, supplier_id, category_key, sheet_id) values ('00000000-0000-4000-8000-000000000003', '71000000-0000-4000-8000-000000000001', 'SPA', 'FAKE_sheet_id_00000000002')$$, false);
select from pg_temp.check_sql('SharePoint link accepted', 'authenticated', 1,
  $$update supplier_price_sheets set sheet_id = 'https://fake-my.sharepoint.com/:x:/g/personal/a_b/FAKE_id-1', skipped_tabs = array['Cũ']$$, true);
select from pg_temp.check_sql('look-alike host refused', 'authenticated', 1,
  $$update supplier_price_sheets set sheet_id = 'https://fake.sharepoint.com.evil.test/:x:/g/personal/a_b'$$, false);
select from pg_temp.check_sql('nobody writes the list of tabs by hand', 'authenticated', 1,
  $$update supplier_price_sheets set tabs = array['X']$$, false);
select from pg_temp.check_sql('a whole link refused', 'authenticated', 1,
  $$update supplier_price_sheets set sheet_id = 'https://docs.google.com/spreadsheets/d/FAKE'$$, false);
select from pg_temp.check_sql('supplier of another website refused', 'service_role', null,
  $$insert into supplier_price_sheets (website_id, supplier_id, category_key, sheet_id) values ('00000000-0000-4000-8000-000000000004', '71000000-0000-4000-8000-000000000001', 'GROUP_TOUR', 'FAKE_sheet_id_00000000002')$$, false);
select from pg_temp.check_sql('ACCOUNTANT changes the days', 'authenticated', 1, $$update supplier_price_sheets set remind_days = 60$$, true);
select from pg_temp.check_sql('10 days refused', 'authenticated', 1, $$update supplier_price_sheets set remind_days = 10$$, false);
select from pg_temp.check_sql('nobody edits a reading by hand', 'authenticated', 1, $$update supplier_price_sheets set programs = '[]'$$, false);
select from pg_temp.check_sql('nobody writes changes by hand', 'authenticated', 6, $$update supplier_price_sheet_changes set changes = '[]'$$, false);
select from pg_temp.check_sql('nobody deletes a sheet', 'authenticated', 6, $$delete from supplier_price_sheets$$, false);
select from pg_temp.check_sql('server saves a reading', 'service_role', null, $$update supplier_price_sheets set programs = '[]', error = null$$, true);

-- Another link starts a fresh reading.
update supplier_price_sheets set remind_days = 50 where supplier_id = :sup;
select from pg_temp.is('other edits keep the reading', (select programs::text from supplier_price_sheets where supplier_id = :sup), '[]');
update supplier_price_sheets set sheet_id = 'FAKE_sheet_id_00000000009' where supplier_id = :sup;
select from pg_temp.is('another link clears the reading', (select coalesce(programs::text, checked_at::text) from supplier_price_sheets where supplier_id = :sup), null);

select case when ok then 'PASS' else 'FAIL' end as result, label, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'supplier price sheets tests failed'; end if;
end $$;
