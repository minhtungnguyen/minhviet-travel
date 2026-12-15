-- supplier_documents_hotel_spec.test.sql
-- RLS + guard tests for migrations/0054_supplier_documents_hotel_spec.sql,
-- policies/0036 and seeds/0054. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- PRODUCT, MARKETING, ADMIN, SALES, BOOKING, CONTENT_WRITER, SALES_MANAGER
insert into auth.users (id, email) values
  ('54545454-0000-4000-8000-000000000001', 'sanpham@test.local'),
  ('54545454-0000-4000-8000-000000000002', 'marketing@test.local'),
  ('54545454-0000-4000-8000-000000000003', 'admin@test.local'),
  ('54545454-0000-4000-8000-000000000004', 'sale@test.local'),
  ('54545454-0000-4000-8000-000000000005', 'booking@test.local'),
  ('54545454-0000-4000-8000-000000000006', 'ctv@test.local'),
  ('54545454-0000-4000-8000-000000000007', 'tpkd@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '54545454-%';
insert into user_roles (user_profile_id, role_id)
select '54545454-0000-4000-8000-000000000001'::uuid, id from roles where key = 'PRODUCT' union all
select '54545454-0000-4000-8000-000000000002'::uuid, id from roles where key = 'MARKETING' union all
select '54545454-0000-4000-8000-000000000003'::uuid, id from roles where key = 'ADMIN' union all
select '54545454-0000-4000-8000-000000000004'::uuid, id from roles where key = 'SALES' union all
select '54545454-0000-4000-8000-000000000005'::uuid, id from roles where key = 'BOOKING' union all
select '54545454-0000-4000-8000-000000000006'::uuid, id from roles where key = 'CONTENT_WRITER' union all
select '54545454-0000-4000-8000-000000000007'::uuid, id from roles where key = 'SALES_MANAGER';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '54545454-%';

-- Supabase grants table rights on storage.objects to authenticated; the shim does not.
grant select, insert, update, delete on storage.objects to authenticated;

-- Fake data written as postgres (no auth.uid()).
insert into suppliers (id, website_id, code, full_name, short_name, tax_code) values
  ('5d000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'VPHL', 'Công ty Giả lập Khách sạn', 'Khách sạn Giả', '0100000001'),
  ('5d000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'XYZ', 'Công ty Giả lập Hai', null, null);
insert into showroom_areas (id, website_id, kind, slug, name, region) values
  ('5e000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'HOTEL', 'vung-gia', 'Vùng giả', 'Miền Bắc'),
  ('5e000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'CRUISE', 'vinh-gia', 'Vịnh giả', 'Miền Bắc');
insert into showroom_items (id, website_id, kind, area_id, slug, name, summary, status, property_type, star_rating, star_basis, spec) values
  ('5f000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'HOTEL', '5e000000-0000-4000-8000-000000000001',
   'ks-gia', 'Khách sạn giả', 'Tóm tắt', 'DRAFT', 'RESORT', 5, 'SUPPLIER', '{"checkIn":"14:00"}'),
  ('5f000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'CRUISE', '5e000000-0000-4000-8000-000000000002',
   'tau-gia', 'Tàu giả', 'Tóm tắt', 'DRAFT', null, null, null, '{}'),
  ('5f000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'HOTEL', '5e000000-0000-4000-8000-000000000001',
   'ks-dang', 'Khách sạn đã đăng', 'Tóm tắt', 'PUBLISHED', 'HOTEL', 4, 'SUPPLIER', '{"checkIn":"14:00"}');
insert into supplier_documents (id, website_id, supplier_id, showroom_item_id, kind, title, file_path, file_name, valid_from, valid_to) values
  ('60000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001',
   '5f000000-0000-4000-8000-000000000001', 'TA_RATE', 'Giá TA 2027',
   'suppliers/5d000000-0000-4000-8000-000000000001/locked/gia-ta-2027.xlsx', 'gia-ta-2027.xlsx', '2027-01-01', '2027-12-31');
insert into supplier_documents (id, website_id, supplier_id, kind, title, links) values
  ('60000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001',
   'PHOTO_LINK', 'Ảnh khách sạn', '[{"label":"Drive","url":"https://drive.google.com/drive/folders/gia"}]');
insert into storage.objects (bucket_id, name) values
  ('supplier-private', 'suppliers/5d000000-0000-4000-8000-000000000001/locked/gia-ta-2027.xlsx'),
  ('media-private', 'ai-import/gia.docx');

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

-- Constraints (as postgres) -------------------------------------------------------
do $$ begin
  begin
    insert into suppliers (website_id, code, full_name, tax_code) values ('00000000-0000-4000-8000-000000000003', 'TRUNG', 'Trùng MST', '0100000001');
    insert into results values ('duplicate tax code refused', false, 'inserted');
  exception when unique_violation then insert into results values ('duplicate tax code refused', true, 'unique');
  end;
  begin
    update suppliers set service_types = array['HOTEL', 'SPA'] where code = 'XYZ';
    insert into results values ('unknown service type refused', false, 'updated');
  exception when check_violation then insert into results values ('unknown service type refused', true, 'check');
  end;
  begin
    update showroom_items set property_type = 'RESORT' where slug = 'tau-gia';
    insert into results values ('property type only for hotels', false, 'updated');
  exception when check_violation then insert into results values ('property type only for hotels', true, 'check');
  end;
  begin
    update showroom_items set star_rating = 6 where slug = 'ks-gia';
    insert into results values ('star 6 refused', false, 'updated');
  exception when check_violation then insert into results values ('star 6 refused', true, 'check');
  end;
  begin
    update showroom_items set spec = '[]' where slug = 'ks-gia';
    insert into results values ('spec must be an object', false, 'updated');
  exception when check_violation then insert into results values ('spec must be an object', true, 'check');
  end;
  begin
    update showroom_items set supplier_id = '5d000000-0000-4000-8000-000000000001', internal_code = 'ks-vphl-1' where slug = 'ks-gia';
    insert into results values ('bad hotel code format refused', false, 'updated');
  exception when check_violation then insert into results values ('bad hotel code format refused', true, 'check');
  end;
  begin
    insert into supplier_documents (website_id, supplier_id, kind, title) values
      ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'OTHER', 'Trống');
    insert into results values ('empty document refused', false, 'inserted');
  exception when check_violation then insert into results values ('empty document refused', true, 'check');
  end;
  begin
    insert into supplier_documents (website_id, supplier_id, kind, title, content, valid_from, valid_to) values
      ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'PROMOTION', 'KM', 'x', '2027-05-01', '2027-04-01');
    insert into results values ('end before start refused', false, 'inserted');
  exception when check_violation then insert into results values ('end before start refused', true, 'check');
  end;
  begin
    insert into supplier_documents (website_id, supplier_id, kind, title, file_path, file_name) values
      ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'TA_RATE', 'Sai thư mục',
       'suppliers/5d000000-0000-4000-8000-000000000002/locked/x.xlsx', 'x.xlsx');
    insert into results values ('file outside supplier folder refused', false, 'inserted');
  exception when check_violation then insert into results values ('file outside supplier folder refused', true, 'check');
  end;
end $$;

-- Permissions -------------------------------------------------------------------
insert into results
select 'only 8 roles hold supplier.rates.read', count(*) = 0, string_agg(r.key, ',')
from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
where p.key = 'supplier.rates.read'
  and r.key not in ('SUPER_ADMIN', 'CEO', 'MANAGER', 'PRODUCT', 'SALES_MANAGER', 'BOOKING', 'CHIEF_ACCOUNTANT', 'ACCOUNTANT');
insert into results
select 'admin and sales lack supplier.rates.read', count(*) = 0, string_agg(r.key, ',')
from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
where p.key = 'supplier.rates.read' and r.key in ('ADMIN', 'SALES', 'MARKETING', 'CONTENT_EDITOR', 'CONTENT_WRITER', 'CUSTOMER_CARE');

-- Reading the locked drawer -------------------------------------------------------
select from pg_temp.check_sql('product reads TA rates', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$select 1 from supplier_documents where kind = 'TA_RATE'$q$, true);
select from pg_temp.check_sql('booking reads TA rates', 'authenticated', '54545454-0000-4000-8000-000000000005',
  $q$select 1 from supplier_documents where kind = 'TA_RATE'$q$, true);
select from pg_temp.check_sql('sales manager reads TA rates', 'authenticated', '54545454-0000-4000-8000-000000000007',
  $q$select 1 from supplier_documents where kind = 'TA_RATE'$q$, true);
select from pg_temp.check_sql('marketing cannot see TA rows', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$select 1 from supplier_documents where kind = 'TA_RATE'$q$, false);
select from pg_temp.check_sql('admin cannot see TA rows', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$select 1 from supplier_documents where kind = 'TA_RATE'$q$, false);
select from pg_temp.check_sql('sales staff cannot see TA rows', 'authenticated', '54545454-0000-4000-8000-000000000004',
  $q$select 1 from supplier_documents where kind = 'TA_RATE'$q$, false);
select from pg_temp.check_sql('marketing sees Drive link', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$select 1 from supplier_documents where kind = 'PHOTO_LINK'$q$, true);
select from pg_temp.check_sql('sales sees Drive link', 'authenticated', '54545454-0000-4000-8000-000000000004',
  $q$select 1 from supplier_documents where kind = 'PHOTO_LINK'$q$, true);
select from pg_temp.check_sql('content writer sees no documents', 'authenticated', '54545454-0000-4000-8000-000000000006',
  $q$select 1 from supplier_documents$q$, false);
select from pg_temp.check_sql('anon sees no documents', 'anon', null, $q$select 1 from supplier_documents$q$, false);
select from pg_temp.check_sql('marketing sees supplier names', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$select 1 from suppliers where code = 'VPHL'$q$, true);
select from pg_temp.check_sql('content writer sees no suppliers', 'authenticated', '54545454-0000-4000-8000-000000000006',
  $q$select 1 from suppliers$q$, false);

-- Writing -------------------------------------------------------------------------
select from pg_temp.check_sql('product adds TA rate', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, content)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'SALES_POLICY', 'Chính sách', 'Cọc 50%')$q$, true);
select from pg_temp.check_sql('admin adds Drive link', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, links)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'PHOTO_LINK', 'Ảnh 2', '[{"label":"x","url":"https://drive.google.com/x"}]')$q$, true);
select from pg_temp.check_sql('admin cannot add TA rate', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, content)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'TA_RATE', 'Giá', 'x')$q$, false);
select from pg_temp.check_sql('admin cannot turn a Drive link into a contract', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$update supplier_documents set kind = 'CONTRACT' where id = '60000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('marketing cannot add documents', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, content)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'PROMOTION', 'KM', 'x')$q$, false);
select from pg_temp.check_sql('booking cannot add documents', 'authenticated', '54545454-0000-4000-8000-000000000005',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, content)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'PROMOTION', 'KM', 'x')$q$, false);
select from pg_temp.check_sql('product archives a TA rate', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update supplier_documents set status = 'ARCHIVED' where id = '60000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('product cannot move a document to another supplier', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update supplier_documents set supplier_id = '5d000000-0000-4000-8000-000000000002' where id = '60000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('admin cannot point a Drive link at a locked file', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$update supplier_documents set file_path = 'suppliers/5d000000-0000-4000-8000-000000000001/locked/gia-ta-2027.xlsx', file_name = 'x.xlsx'
     where id = '60000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('admin cannot add a general file in the locked folder', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, file_path, file_name)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'BROCHURE', 'Lén', 'suppliers/5d000000-0000-4000-8000-000000000001/locked/y.pdf', 'y.pdf')$q$, false);
select from pg_temp.check_sql('product adds a brochure file in the general folder', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$insert into supplier_documents (website_id, supplier_id, kind, title, file_path, file_name)
     values ('00000000-0000-4000-8000-000000000003', '5d000000-0000-4000-8000-000000000001', 'BROCHURE', 'Fact sheet', 'suppliers/5d000000-0000-4000-8000-000000000001/general/fs.pdf', 'fs.pdf')$q$, true);
select from pg_temp.check_sql('a locked file cannot move to the general drawer', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update supplier_documents set kind = 'OTHER' where id = '60000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('nobody deletes documents', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$delete from supplier_documents where id = '60000000-0000-4000-8000-000000000002'$q$, false);

-- Locked file bucket: no direct access for anyone signed in -----------------------
select from pg_temp.check_sql('marketing still reads media-private (unchanged)', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$select 1 from storage.objects where bucket_id = 'media-private'$q$, true);
select from pg_temp.check_sql('marketing cannot read supplier-private', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$select 1 from storage.objects where bucket_id = 'supplier-private'$q$, false);
select from pg_temp.check_sql('admin cannot read supplier-private directly', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$select 1 from storage.objects where bucket_id = 'supplier-private'$q$, false);
select from pg_temp.check_sql('product cannot read supplier-private directly', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$select 1 from storage.objects where bucket_id = 'supplier-private'$q$, false);
select from pg_temp.check_sql('admin cannot upload to supplier-private', 'authenticated', '54545454-0000-4000-8000-000000000003',
  $q$insert into storage.objects (bucket_id, name) values ('supplier-private', 'suppliers/x/y.pdf')$q$, false);
insert into results select 'supplier-private bucket is private', not public, coalesce(public::text, 'missing')
from storage.buckets where id = 'supplier-private';

-- Hotel spec: public columns vs staff-only ----------------------------------------
select from pg_temp.check_sql('anon reads hotel spec columns', 'anon', null,
  $q$select property_type, star_rating, star_basis, spec from showroom_items where slug = 'ks-dang'$q$, true);
select from pg_temp.check_sql('anon cannot read supplier of a hotel', 'anon', null,
  $q$select supplier_id from showroom_items$q$, false);
select from pg_temp.check_sql('anon cannot read hotel internal code', 'anon', null,
  $q$select internal_code from showroom_items$q$, false);
select from pg_temp.check_sql('marketing (no supplier.read) cannot set hotel supplier', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$update showroom_items set supplier_id = '5d000000-0000-4000-8000-000000000001' where slug = 'ks-gia'$q$, false);
select from pg_temp.check_sql('marketing edits hotel spec', 'authenticated', '54545454-0000-4000-8000-000000000002',
  $q$update showroom_items set spec = '{"checkIn":"15:00"}' where slug = 'ks-gia'$q$, true);
select from pg_temp.check_sql('code must carry the supplier ký hiệu', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update showroom_items set supplier_id = '5d000000-0000-4000-8000-000000000001', internal_code = 'KS_XYZ_001' where slug = 'ks-gia'$q$, false);
select from pg_temp.check_sql('product sets supplier + hotel code', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update showroom_items set supplier_id = '5d000000-0000-4000-8000-000000000001', internal_code = 'KS_VPHL_001' where slug = 'ks-gia'$q$, true);

update showroom_items set supplier_id = '5d000000-0000-4000-8000-000000000001', internal_code = 'KS_VPHL_001' where slug = 'ks-gia';
select from pg_temp.check_sql('hotel code frozen once saved', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update showroom_items set internal_code = 'KS_VPHL_002' where slug = 'ks-gia'$q$, false);
select from pg_temp.check_sql('supplier ký hiệu frozen once in a hotel code', 'authenticated', '54545454-0000-4000-8000-000000000001',
  $q$update suppliers set code = 'VPHL2' where code = 'VPHL'$q$, false);

-- Guards are not callable as RPC
select from pg_temp.check_sql('document guard not executable', 'authenticated', '54545454-0000-4000-8000-000000000001', 'select supplier_documents_guard()', false);
select from pg_temp.check_sql('hotel supplier guard not executable', 'authenticated', '54545454-0000-4000-8000-000000000001', 'select showroom_items_guard_supplier()', false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'supplier documents / hotel spec tests failed'; end if;
end $$;
