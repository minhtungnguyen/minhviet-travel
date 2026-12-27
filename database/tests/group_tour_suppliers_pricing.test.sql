-- group_tour_suppliers_pricing.test.sql
-- RLS + guard tests for migrations/0052_group_tour_suppliers_pricing.sql,
-- policies/0034 and seeds/0052. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- CEO, ACCOUNTANT, PRODUCT, SALES_MANAGER, OPS_MANAGER
insert into auth.users (id, email) values
  ('52525252-0000-4000-8000-000000000001', 'ceo@test.local'),
  ('52525252-0000-4000-8000-000000000002', 'ketoan@test.local'),
  ('52525252-0000-4000-8000-000000000003', 'sanpham@test.local'),
  ('52525252-0000-4000-8000-000000000004', 'tpkd@test.local'),
  ('52525252-0000-4000-8000-000000000005', 'tpdh@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '52525252-%';
insert into user_roles (user_profile_id, role_id)
select '52525252-0000-4000-8000-000000000001'::uuid, id from roles where key = 'CEO' union all
select '52525252-0000-4000-8000-000000000002'::uuid, id from roles where key = 'ACCOUNTANT' union all
select '52525252-0000-4000-8000-000000000003'::uuid, id from roles where key = 'PRODUCT' union all
select '52525252-0000-4000-8000-000000000004'::uuid, id from roles where key = 'SALES_MANAGER' union all
select '52525252-0000-4000-8000-000000000005'::uuid, id from roles where key = 'OPS_MANAGER';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '52525252-%';

-- Fake data written as postgres (no auth.uid()).
insert into suppliers (id, website_id, code, full_name) values
  ('5a000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'DSV', 'Công ty Giả lập Một'),
  ('5a000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'ABC', 'Công ty Giả lập Hai');
insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status,
  supplier_id, internal_code, child_percent, infant_percent, group_discounts) values
  ('5b000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'tq-gia', 'Trung Quốc giả',
   'Tóm tắt', 5, 4, 'Trung Quốc', 'PUBLISHED', '5a000000-0000-4000-8000-000000000001', 'MV_DSV_TQ_001', 90, 20,
   '[{"mode":"PER_GUEST","minGuests":2,"amount":500000},{"mode":"PER_GROUP","minGuests":10,"amount":2000000}]');
insert into group_tour_departures (id, tour_id, departure_date, price_adult) values
  ('5c000000-0000-4000-8000-000000000001', '5b000000-0000-4000-8000-000000000001', '2027-03-01', 9990000);
insert into group_tour_costs (tour_id, departure_id, cost_adult) values
  ('5b000000-0000-4000-8000-000000000001', '5c000000-0000-4000-8000-000000000001', 8000000);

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

-- Constraints (as postgres)
do $$ begin
  begin
    insert into suppliers (website_id, code, full_name) values ('00000000-0000-4000-8000-000000000003', 'DSV', 'Trùng ký hiệu');
    insert into results values ('duplicate supplier code refused', false, 'inserted');
  exception when unique_violation then insert into results values ('duplicate supplier code refused', true, 'unique');
  end;
  begin
    update group_tours set internal_code = 'dsv-tq-1' where id = '5b000000-0000-4000-8000-000000000001';
    insert into results values ('bad internal code format refused', false, 'updated');
  exception when check_violation then insert into results values ('bad internal code format refused', true, 'check');
  end;
  begin
    update group_tours set compare_group = 'Đà Nẵng 4N3Đ' where id = '5b000000-0000-4000-8000-000000000001';
    insert into results values ('bad compare group key refused', false, 'updated');
  exception when check_violation then insert into results values ('bad compare group key refused', true, 'check');
  end;
  begin
    update group_tours set spec = '[]' where id = '5b000000-0000-4000-8000-000000000001';
    insert into results values ('spec must be an object', false, 'updated');
  exception when check_violation then insert into results values ('spec must be an object', true, 'check');
  end;
  begin
    update group_tours set child_percent = 120 where id = '5b000000-0000-4000-8000-000000000001';
    insert into results values ('child percent over 100 refused', false, 'updated');
  exception when check_violation then insert into results values ('child percent over 100 refused', true, 'check');
  end;
end $$;

-- Anonymous visitor: price policy and tour code yes (published tours only), supplier / cost no
select from pg_temp.check_sql('anon reads % and group discounts', 'anon', null,
  'select child_percent, infant_percent, infant_age_under, child_age_under, group_discounts, compare_group, spec from group_tours', true);
select from pg_temp.check_sql('anon reads the tour code', 'anon', null, 'select internal_code from group_tours', true);
select from pg_temp.check_sql('anon cannot write the tour code', 'anon', null, $q$update group_tours set internal_code = 'MV_DSV_TQ_099'$q$, false);
select from pg_temp.check_sql('anon cannot read supplier_id', 'anon', null, 'select supplier_id from group_tours', false);
select from pg_temp.check_sql('anon cannot read suppliers', 'anon', null, 'select * from suppliers', false);
select from pg_temp.check_sql('anon cannot read costs', 'anon', null, 'select * from group_tour_costs', false);

-- Cost: CEO + ACCOUNTANT yes; PRODUCT, SALES_MANAGER, OPS_MANAGER no (owner card 14/12)
select from pg_temp.check_sql('ceo reads cost', 'authenticated', '52525252-0000-4000-8000-000000000001', 'select cost_adult from group_tour_costs', true);
select from pg_temp.check_sql('accountant reads cost', 'authenticated', '52525252-0000-4000-8000-000000000002', 'select cost_adult from group_tour_costs', true);
select from pg_temp.check_sql('accountant updates cost', 'authenticated', '52525252-0000-4000-8000-000000000002',
  'update group_tour_costs set cost_adult = 8100000', true);
select from pg_temp.check_sql('accountant adds tour-level cost', 'authenticated', '52525252-0000-4000-8000-000000000002',
  $q$insert into group_tour_costs (tour_id, cost_adult) values ('5b000000-0000-4000-8000-000000000001', 7900000)$q$, true);
select from pg_temp.check_sql('product cannot read cost', 'authenticated', '52525252-0000-4000-8000-000000000003', 'select cost_adult from group_tour_costs', false);
select from pg_temp.check_sql('product cannot write cost', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$insert into group_tour_costs (tour_id, cost_adult) values ('5b000000-0000-4000-8000-000000000001', 1)$q$, false);
select from pg_temp.check_sql('sales manager cannot read cost', 'authenticated', '52525252-0000-4000-8000-000000000004', 'select cost_adult from group_tour_costs', false);
select from pg_temp.check_sql('ops manager cannot read cost', 'authenticated', '52525252-0000-4000-8000-000000000005', 'select cost_adult from group_tour_costs', false);
select from pg_temp.check_sql('ceo cannot attach a cost to a departure of another tour', 'authenticated', '52525252-0000-4000-8000-000000000001',
  $q$insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region)
       values ('5b000000-0000-4000-8000-000000000009','00000000-0000-4000-8000-000000000003','INTERNATIONAL','khac','Khác','Y',3,2,'Lào');
     insert into group_tour_costs (tour_id, departure_id, cost_adult)
       values ('5b000000-0000-4000-8000-000000000009', '5c000000-0000-4000-8000-000000000001', 1)$q$, false);

-- Suppliers
select from pg_temp.check_sql('product reads suppliers', 'authenticated', '52525252-0000-4000-8000-000000000003', 'select full_name from suppliers', true);
select from pg_temp.check_sql('product adds a supplier', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$insert into suppliers (website_id, code, full_name) values ('00000000-0000-4000-8000-000000000003', 'XYZ', 'Công ty Giả lập Ba')$q$, true);
select from pg_temp.check_sql('accountant reads suppliers', 'authenticated', '52525252-0000-4000-8000-000000000002', 'select full_name from suppliers', true);
select from pg_temp.check_sql('accountant cannot add a supplier', 'authenticated', '52525252-0000-4000-8000-000000000002',
  $q$insert into suppliers (website_id, code, full_name) values ('00000000-0000-4000-8000-000000000003', 'QQQ', 'X')$q$, false);
-- seeds/0054 (owner 15/12): trưởng phòng Kinh doanh xem hồ sơ NCC + giá TA, nên thấy tên NCC.
select from pg_temp.check_sql('sales manager reads suppliers (hồ sơ NCC)', 'authenticated', '52525252-0000-4000-8000-000000000004', 'select full_name from suppliers', true);
select from pg_temp.check_sql('code used in a tour code cannot change', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$update suppliers set code = 'DSX' where code = 'DSV'$q$, false);
select from pg_temp.check_sql('unused code can change', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$update suppliers set code = 'ABD' where code = 'ABC'$q$, true);
select from pg_temp.check_sql('no one deletes a supplier', 'authenticated', '52525252-0000-4000-8000-000000000001',
  $q$delete from suppliers where code = 'ABC'$q$, false);

-- Picking a supplier for a tour needs supplier.read: CONTENT_EDITOR manages tours but has none.
insert into auth.users (id, email) values ('52525252-0000-4000-8000-000000000006', 'bientap@test.local');
insert into user_profiles (id, display_name, account_status) values ('52525252-0000-4000-8000-000000000006', 'BT', 'ACTIVE');
insert into user_roles (user_profile_id, role_id) select '52525252-0000-4000-8000-000000000006'::uuid, id from roles where key = 'CONTENT_EDITOR';
select from pg_temp.check_sql('editor cannot attach a supplier to a draft', 'authenticated', '52525252-0000-4000-8000-000000000006',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region, supplier_id)
     values ('00000000-0000-4000-8000-000000000003','INTERNATIONAL','nhap','Nháp','Y',3,2,'Lào','5a000000-0000-4000-8000-000000000002')$q$, false);
select from pg_temp.check_sql('editor creates a draft without supplier', 'authenticated', '52525252-0000-4000-8000-000000000006',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region)
     values ('00000000-0000-4000-8000-000000000003','INTERNATIONAL','nhap','Nháp','Y',3,2,'Lào')$q$, true);
select from pg_temp.check_sql('product attaches a supplier to a draft', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region, supplier_id, internal_code)
     values ('00000000-0000-4000-8000-000000000003','INTERNATIONAL','nhap','Nháp','Y',3,2,'Lào','5a000000-0000-4000-8000-000000000002','MV_ABC_LA_001')$q$, true);
select from pg_temp.check_sql('duplicate internal code refused', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region, internal_code)
     values ('00000000-0000-4000-8000-000000000003','INTERNATIONAL','nhap-2','Nháp','Y',3,2,'Lào','MV_DSV_TQ_001')$q$, false);

-- Independent review 14/12: internal code frozen, needs supplier.read, prefix = supplier code
insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status, supplier_id, internal_code)
values ('5b000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'tq-nhap-gia', 'Nháp có mã',
  'Tóm tắt', 5, 4, 'Trung Quốc', 'DRAFT', '5a000000-0000-4000-8000-000000000001', 'MV_DSV_TQ_002');
select from pg_temp.check_sql('anon does not see the code of a draft', 'anon', null,
  $q$select internal_code from group_tours where id = '5b000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('editor edits a coded draft without touching the code', 'authenticated', '52525252-0000-4000-8000-000000000006',
  $q$update group_tours set summary = 'Sửa' where id = '5b000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('editor cannot set an internal code', 'authenticated', '52525252-0000-4000-8000-000000000006',
  $q$update group_tours set internal_code = 'MV_DSV_TQ_009' where id = '5b000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('editor cannot clear the supplier', 'authenticated', '52525252-0000-4000-8000-000000000006',
  $q$update group_tours set supplier_id = null where id = '5b000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('product cannot change a saved internal code', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$update group_tours set internal_code = 'MV_DSV_TQ_002' where id = '5b000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('code must start with the supplier ky hieu', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region, supplier_id, internal_code)
     values ('00000000-0000-4000-8000-000000000003','INTERNATIONAL','nhap-3','Nháp','Y',3,2,'Lào','5a000000-0000-4000-8000-000000000002','MV_DSV_LA_001')$q$, false);
select from pg_temp.check_sql('product still edits other fields of a coded tour', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$update group_tours set summary = 'Tóm tắt mới' where id = '5b000000-0000-4000-8000-000000000001'$q$, true);

-- Owner 23/12/2026 (migration 0061, policies/0043): every code starts with MV_
do $$ begin
  begin
    update group_tours set internal_code = 'DSV_TQ_007' where id = '5b000000-0000-4000-8000-000000000001';
    insert into results values ('code without MV_ refused', false, 'accepted');
  exception when check_violation then insert into results values ('code without MV_ refused', true, 'refused'); end;
end $$;
select from pg_temp.check_sql('product cannot save a code without MV_', 'authenticated', '52525252-0000-4000-8000-000000000003',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region, supplier_id, internal_code)
     values ('00000000-0000-4000-8000-000000000003','INTERNATIONAL','nhap-4','Nháp','Y',3,2,'Lào','5a000000-0000-4000-8000-000000000002','ABC_LA_002')$q$, false);

-- ADMIN never sees giá vốn, even after the old "ADMIN gets everything" seeds re-run
insert into auth.users (id, email) values ('52525252-0000-4000-8000-000000000007', 'admin@test.local');
insert into user_profiles (id, display_name, account_status) values ('52525252-0000-4000-8000-000000000007', 'AD', 'ACTIVE');
insert into user_roles (user_profile_id, role_id) select '52525252-0000-4000-8000-000000000007'::uuid, id from roles where key = 'ADMIN';
insert into user_organization_memberships (user_profile_id, organization_id) values ('52525252-0000-4000-8000-000000000007', '00000000-0000-4000-8000-000000000001');
select from pg_temp.check_sql('admin cannot read costs', 'authenticated', '52525252-0000-4000-8000-000000000007', 'select * from group_tour_costs', false);
insert into results
select 'only 4 roles hold group_tour.cost.*', count(*) = 0, string_agg(r.key, ',')
from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
where p.key like 'group_tour.cost.%' and r.key not in ('SUPER_ADMIN', 'CEO', 'CHIEF_ACCOUNTANT', 'ACCOUNTANT');

-- Guards are not callable as RPC
select from pg_temp.check_sql('supplier guard not executable', 'authenticated', '52525252-0000-4000-8000-000000000001', 'select suppliers_guard_code()', false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'group tour suppliers/pricing tests failed'; end if;
end $$;
