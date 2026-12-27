-- product_supplier_bulk_link.test.sql
-- Admin → Nhà cung cấp → Gắn cho sản phẩm changes only supplier_id (and a
-- hotel's first code) on tours, hotels, ships and combos. No new SQL: this
-- checks that the existing guards allow exactly that. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
\pset footer off

insert into auth.users (id, email) values
  ('58000000-0000-4000-8000-0000000000a1', 'product@test.local'),
  ('58000000-0000-4000-8000-0000000000a2', 'writer@test.local');
insert into user_profiles (id, display_name, account_status) select id, email, 'ACTIVE' from auth.users where id::text like '58000000-%';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '58000000-%';
insert into user_roles (user_profile_id, role_id)
select '58000000-0000-4000-8000-0000000000a1'::uuid, id from roles where key = 'PRODUCT' union all
select '58000000-0000-4000-8000-0000000000a2'::uuid, id from roles where key = 'CONTENT_WRITER';

insert into suppliers (id, website_id, code, full_name) values
  ('58000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000003', 'AAA', 'Công ty Giả lập Một'),
  ('58000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000003', 'BBB', 'Công ty Giả lập Hai');
insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status, supplier_id, internal_code) values
  ('58000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'tour-gia-1', 'Tour giả', 'Tóm tắt', 3, 2, 'Miền Bắc', 'PUBLISHED', null, null),
  ('58000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'tour-gia-2', 'Tour giả có mã', 'Tóm tắt', 3, 2, 'Miền Bắc', 'DRAFT',
   '58000000-0000-4000-8000-0000000000b1', 'MV_AAA_VN_001');
insert into showroom_areas (id, website_id, kind, slug, name, region) values
  ('58000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000003', 'HOTEL', 'vung-gia', 'Vùng giả', 'Miền Bắc'),
  ('58000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-000000000003', 'CRUISE', 'vinh-gia', 'Vịnh giả', 'Miền Bắc');
insert into showroom_items (id, website_id, kind, area_id, slug, name, summary, status, property_type) values
  ('58000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000003', 'HOTEL', '58000000-0000-4000-8000-0000000000d1', 'ks-gia', 'Khách sạn giả', 'Tóm tắt', 'PUBLISHED', 'HOTEL'),
  ('58000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-000000000003', 'CRUISE', '58000000-0000-4000-8000-0000000000d2', 'tau-gia', 'Tàu giả', 'Tóm tắt', 'PUBLISHED', null);
update combos set status = 'PUBLISHED' where id = 'c5700000-0000-4000-8000-000000000001';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;
create or replace function pg_temp.t(label text, uid text, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', uid, true);
    set local role authenticated;
    execute sql;
    get diagnostics n = row_count;
    reset role;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  insert into results values (label, (err is null and coalesce(n, 0) > 0) = expect_ok, coalesce(err, 'ok rows=' || n));
end $$;

\set product '''58000000-0000-4000-8000-0000000000a1'''
\set writer '''58000000-0000-4000-8000-0000000000a2'''
select from pg_temp.t('live tour gets a supplier', :product, $q$update group_tours set supplier_id = '58000000-0000-4000-8000-0000000000b1' where id = '58000000-0000-4000-8000-0000000000c1' and supplier_id is null returning id$q$, true);
select from pg_temp.t('live ship gets a supplier, no code', :product, $q$update showroom_items set supplier_id = '58000000-0000-4000-8000-0000000000b1' where id = '58000000-0000-4000-8000-0000000000e2' returning id$q$, true);
select from pg_temp.t('live hotel gets a supplier and its code', :product, $q$update showroom_items set supplier_id = '58000000-0000-4000-8000-0000000000b1', internal_code = 'KS_AAA_001' where id = '58000000-0000-4000-8000-0000000000e1' returning id$q$, true);
select from pg_temp.t('live combo gets a supplier', :product, $q$update combos set supplier_id = '58000000-0000-4000-8000-0000000000b1' where id = 'c5700000-0000-4000-8000-000000000001' returning id$q$, true);
select from pg_temp.t('tour with a code cannot move to another supplier', :product, $q$update group_tours set supplier_id = '58000000-0000-4000-8000-0000000000b2' where id = '58000000-0000-4000-8000-0000000000c2' returning id$q$, false);
select from pg_temp.t('writer cannot link a tour', :writer, $q$update group_tours set supplier_id = '58000000-0000-4000-8000-0000000000b1' where id = '58000000-0000-4000-8000-0000000000c1' returning id$q$, false);
select from pg_temp.t('writer cannot link a ship', :writer, $q$update showroom_items set supplier_id = '58000000-0000-4000-8000-0000000000b1' where id = '58000000-0000-4000-8000-0000000000e2' returning id$q$, false);
select from pg_temp.t('writer cannot link a combo', :writer, $q$update combos set supplier_id = '58000000-0000-4000-8000-0000000000b1' where id = 'c5700000-0000-4000-8000-000000000001' returning id$q$, false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'bulk supplier link tests failed'; end if;
end $$;
