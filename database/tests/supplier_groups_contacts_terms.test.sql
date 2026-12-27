-- supplier_groups_contacts_terms.test.sql
-- Tests for migrations/0065, policies/0047, seeds/0072. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('65656565-0000-4000-8000-000000000001', 'sanpham@test.local'),
  ('65656565-0000-4000-8000-000000000002', 'marketing@test.local'),
  ('65656565-0000-4000-8000-000000000003', 'admin@test.local'),
  ('65656565-0000-4000-8000-000000000004', 'sale@test.local'),
  ('65656565-0000-4000-8000-000000000005', 'dieuhanh@test.local'),
  ('65656565-0000-4000-8000-000000000006', 'ctv@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '65656565-%';
insert into user_roles (user_profile_id, role_id)
select v.id::uuid, r.id from (values
  ('65656565-0000-4000-8000-000000000001', 'PRODUCT'),
  ('65656565-0000-4000-8000-000000000002', 'MARKETING'),
  ('65656565-0000-4000-8000-000000000003', 'ADMIN'),
  ('65656565-0000-4000-8000-000000000004', 'SALES'),
  ('65656565-0000-4000-8000-000000000005', 'OPERATION'),
  ('65656565-0000-4000-8000-000000000006', 'CONTENT_WRITER')) v(id, role_key)
join roles r on r.key = v.role_key;
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '65656565-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;

-- Runs one statement as a person, then undoes it. ok = it worked and touched at least one row.
create or replace function pg_temp.check_sql(label text, role_name text, who int, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', case when who is null then '' else '65656565-0000-4000-8000-00000000000' || who end, true);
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
\set sup '''65000000-0000-4000-8000-000000000001'''

-- Data (as postgres) -------------------------------------------------------------
select from pg_temp.is('17 groups per website', (select count(*)::text from supplier_categories where website_id = :site), '17');
select from pg_temp.is('eSIM is a travel group', (select tier from supplier_categories where website_id = :site and name = 'eSIM'), 'TRAVEL');
select from pg_temp.is('34 provinces', (select count(*)::text from provinces where country_code = 'VN' and code <> 'KG'), '34');

-- The old way of writing a contact (new supplier form, AI import) makes a main contact.
insert into suppliers (id, website_id, code, full_name, service_types, contact_name, contact_phone) values
  (:sup, :site, 'GIA', 'Công ty Giả lập', array['GROUP_TOUR', 'LANDTOUR', 'ESIM'], 'Người Một', '0900000001');
select from pg_temp.is('contact on a new supplier becomes the main contact',
  (select name || '/' || phone || '/' || is_primary from supplier_contacts where supplier_id = :sup), 'Người Một/0900000001/true');

-- A second contact does not take over; a chosen main one does, and the supplier row follows.
insert into supplier_contacts (id, website_id, supplier_id, name, phone, service_types) values
  ('66000000-0000-4000-8000-000000000002', :site, :sup, 'Người Hai', '0900000002', array['LANDTOUR']);
select from pg_temp.is('second contact is not main', (select contact_name from suppliers where id = :sup), 'Người Một');
update supplier_contacts set is_primary = true where id = '66000000-0000-4000-8000-000000000002';
select from pg_temp.is('one main contact only', (select string_agg(name, ',') from supplier_contacts where supplier_id = :sup and is_primary), 'Người Hai');
select from pg_temp.is('supplier row follows the main contact', (select contact_name || contact_phone from suppliers where id = :sup), 'Người Hai0900000002');
update supplier_contacts set status = 'ARCHIVED' where id = '66000000-0000-4000-8000-000000000002';
select from pg_temp.is('archiving the main contact promotes the next', (select contact_name from suppliers where id = :sup), 'Người Một');
update suppliers set contact_phone = '0900000009' where id = :sup;
select from pg_temp.is('old column edit reaches the main contact', (select phone from supplier_contacts where supplier_id = :sup and is_primary), '0900000009');
update supplier_contacts set status = 'ARCHIVED' where supplier_id = :sup;
select from pg_temp.is('no contact left: old columns are empty', (select coalesce(contact_name, contact_phone) from suppliers where id = :sup), null);
update supplier_contacts set status = 'ACTIVE' where id = '66000000-0000-4000-8000-000000000002';
select from pg_temp.is('first contact back is main again', (select contact_name from suppliers where id = :sup), 'Người Hai');

insert into supplier_service_terms (website_id, supplier_id, category_key, deposit_percent) values (:site, :sup, 'GROUP_TOUR', 50);

-- Rules -----------------------------------------------------------------------------
select from pg_temp.check_sql('PRODUCT saves address and areas', 'authenticated', 1,
  $$update suppliers set address = 'Số 1', province_code = 'HP', service_countries = '{VN,KR}', service_provinces = '{DN}' where code = 'GIA'$$, true);
select from pg_temp.check_sql('unknown country refused', 'authenticated', 1, $$update suppliers set service_countries = '{ZZ}' where code = 'GIA'$$, false);
select from pg_temp.check_sql('unknown province refused', 'authenticated', 1, $$update suppliers set province_code = 'ZZ' where code = 'GIA'$$, false);
select from pg_temp.check_sql('unknown group refused', 'authenticated', 1, $$update suppliers set service_types = '{SPA}' where code = 'GIA'$$, false);
select from pg_temp.check_sql('unknown group on a contact refused', 'authenticated', 1, $$update supplier_contacts set service_types = '{SPA}'$$, false);
select from pg_temp.check_sql('empty contact refused', 'authenticated', 1,
  $$insert into supplier_contacts (website_id, supplier_id, role_title) values ('00000000-0000-4000-8000-000000000003', '65000000-0000-4000-8000-000000000001', 'Kế toán')$$, false);
select from pg_temp.check_sql('contact with another website refused', 'authenticated', 1,
  $$insert into supplier_contacts (website_id, supplier_id, name) values ('00000000-0000-4000-8000-000000000004', '65000000-0000-4000-8000-000000000001', 'X')$$, false);
select from pg_temp.check_sql('PRODUCT adds a group', 'authenticated', 1,
  $$insert into supplier_categories (website_id, key, name, tier) values ('00000000-0000-4000-8000-000000000003', 'SPA', 'Spa', 'TRAVEL')$$, true);
select from pg_temp.check_sql('same group name refused', 'authenticated', 1,
  $$insert into supplier_categories (website_id, key, name, tier) values ('00000000-0000-4000-8000-000000000003', 'ESIM2', 'ESIM', 'TRAVEL')$$, false);
select from pg_temp.check_sql('PRODUCT hides a group in use', 'authenticated', 1, $$update supplier_categories set status = 'HIDDEN' where key = 'LANDTOUR'$$, true);
select from pg_temp.check_sql('group key never changes', 'authenticated', 1, $$update supplier_categories set key = 'LAND' where key = 'LANDTOUR'$$, false);
select from pg_temp.check_sql('nobody deletes a group', 'authenticated', 1, $$delete from supplier_categories where key = 'EVENT'$$, false);
select from pg_temp.check_sql('nobody deletes a contact', 'authenticated', 1, $$delete from supplier_contacts$$, false);
select from pg_temp.check_sql('license document accepted', 'authenticated', 1,
  $$insert into supplier_documents (website_id, supplier_id, kind, title, content, valid_to) values ('00000000-0000-4000-8000-000000000003', '65000000-0000-4000-8000-000000000001', 'LICENSE', 'Giấy phép lữ hành', 'Số giả', '2027-01-01')$$, true);

-- Who sees and edits -------------------------------------------------------------------
select from pg_temp.check_sql('PRODUCT edits terms', 'authenticated', 1, $$update supplier_service_terms set confirm_hours = 24$$, true);
select from pg_temp.check_sql('ADMIN reads terms', 'authenticated', 3, $$select 1 from supplier_service_terms$$, true);
select from pg_temp.check_sql('OPERATION reads terms', 'authenticated', 5, $$select 1 from supplier_service_terms$$, true);
select from pg_temp.check_sql('OPERATION cannot edit terms', 'authenticated', 5, $$update supplier_service_terms set confirm_hours = 1$$, false);
select from pg_temp.check_sql('SALES cannot read terms', 'authenticated', 4, $$select 1 from supplier_service_terms$$, false);
select from pg_temp.check_sql('MARKETING cannot read terms', 'authenticated', 2, $$select 1 from supplier_service_terms$$, false);
select from pg_temp.check_sql('SALES still sees contacts', 'authenticated', 4, $$select 1 from supplier_contacts$$, true);
select from pg_temp.check_sql('SALES cannot edit contacts', 'authenticated', 4, $$update supplier_contacts set phone = '1'$$, false);
select from pg_temp.check_sql('SALES cannot add groups', 'authenticated', 4,
  $$insert into supplier_categories (website_id, key, name, tier) values ('00000000-0000-4000-8000-000000000003', 'SPA', 'Spa', 'TRAVEL')$$, false);
select from pg_temp.check_sql('CONTENT_WRITER sees no contact', 'authenticated', 6, $$select 1 from supplier_contacts$$, false);
select from pg_temp.check_sql('anon: groups', 'anon', null, $$select 1 from supplier_categories$$, false);
select from pg_temp.check_sql('anon: contacts', 'anon', null, $$select 1 from supplier_contacts$$, false);
select from pg_temp.check_sql('anon: terms', 'anon', null, $$select 1 from supplier_service_terms$$, false);
select from pg_temp.check_sql('anon: group check function', 'anon', null, $$select supplier_category_keys_ok('00000000-0000-4000-8000-000000000003', '{HOTEL}')$$, false);

select case when ok then 'PASS' else 'FAIL' end as result, label, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'supplier groups/contacts/terms tests failed'; end if;
end $$;
