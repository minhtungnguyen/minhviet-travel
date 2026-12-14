-- product_popularity.test.sql
-- Tests for migrations/0070_product_popularity.sql + policies/0050:
-- path → product mapping, lead auto-link, "count once per visitor per day",
-- and who may read / write the counts and tags.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

\set web '''00000000-0000-4000-8000-000000000003'''
\set admin '''55555555-5555-4555-8555-000000000001'''
\set sale '''55555555-5555-4555-8555-000000000002'''
\set mkt '''55555555-5555-4555-8555-000000000003'''

insert into auth.users (id, email) values
  ('55555555-5555-4555-8555-000000000001', 'admin-t@test.local'),
  ('55555555-5555-4555-8555-000000000002', 'sale-t@test.local'),
  ('55555555-5555-4555-8555-000000000003', 'nobody-t@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('55555555-5555-4555-8555-000000000001', 'Quản trị', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000002', 'Sale', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000003', 'Không quyền', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '55555555-5555-4555-8555-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '55555555-5555-4555-8555-000000000002'::uuid, id from roles where key = 'SALES';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated, service_role;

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

-- 1. Path mapping
insert into results select '1.1 tour ghép quốc tế', (select product_type = 'group_tour_international' and product_key = 'nhat-ban-6n5d' from product_ref_from_path('https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban-6n5d?utm_source=zalo#lich')), '';
insert into results select '1.2 tour ghép trong nước', (select product_type = 'group_tour_domestic' and product_key = 'sapa-3n2d' from product_ref_from_path('/tour-ghep-trong-nuoc/sapa-3n2d/')), '';
insert into results select '1.3 so-sanh is not a product', not exists (select 1 from product_ref_from_path('/tour-ghep-quoc-te/so-sanh?ids=a,b')), '';
insert into results select '1.4 hotel + cruise', (select count(*) = 2 from (select * from product_ref_from_path('/hotels/khach-san-a') union all select * from product_ref_from_path('/cruises/du-thuyen-b')) x), '';
insert into results select '1.5 park needs destination + product', (select product_type = 'park' and product_key = 'vinwonders-nha-trang' from product_ref_from_path('/ve-vui-choi/nha-trang/vinwonders-nha-trang')), '';
insert into results select '1.6 ve-vui-choi/ket-qua is not a product', not exists (select 1 from product_ref_from_path('/ve-vui-choi/ket-qua/MV123')), '';
insert into results select '1.7 listing / home / news are not products', not exists (
  select 1 from product_ref_from_path('/tour-ghep-quoc-te') union all select 1 from product_ref_from_path('/') union all select 1 from product_ref_from_path('/tin-tuc/bai-a')), '';

-- 2. Lead auto-link from source_url
insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, source_url) values
  ('e7000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', :web, '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả A', '0900000301', 'https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban-6n5d#bao-gia'),
  ('e7000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', :web, '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả B', '0900000302', 'https://www.minhviettravel.com/contact');
insert into results select '2.1 lead from tour page gets product', (select product_type = 'group_tour_international' and product_key = 'nhat-ban-6n5d' from form_submissions where id = 'e7000000-0000-4000-8000-000000000001'), '';
insert into results select '2.2 lead from /contact has none', (select product_type is null and product_key is null from form_submissions where id = 'e7000000-0000-4000-8000-000000000002'), '';
select from pg_temp.check_sql('2.3 bad product_type rejected', 'postgres', null,
  $q$update form_submissions set product_type = 'blog', product_key = 'x' where id = 'e7000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('2.4 admin can set the product of a lead', 'authenticated', :admin,
  $q$update form_submissions set product_type = 'hotel', product_key = 'khach-san-a' where id = 'e7000000-0000-4000-8000-000000000002'$q$, true);

-- 3. Count once per visitor per day
insert into results select '3.1 first visit counts', record_product_engagement(:web, 'hotel', 'khach-san-a', 'view', 'aaaaaaaaaaaaaaaaaaaaaaaa'), '';
insert into results select '3.2 same visitor again does not', not record_product_engagement(:web, 'hotel', 'khach-san-a', 'view', 'aaaaaaaaaaaaaaaaaaaaaaaa'), '';
insert into results select '3.3 other visitor counts', record_product_engagement(:web, 'hotel', 'khach-san-a', 'view', 'bbbbbbbbbbbbbbbbbbbbbbbb'), '';
insert into results select '3.4 interest is a separate count', record_product_engagement(:web, 'hotel', 'khach-san-a', 'interest', 'aaaaaaaaaaaaaaaaaaaaaaaa'), '';
insert into results select '3.5 daily total = 2 views, 1 interest',
  (select string_agg(kind || '=' || visitors, ',' order by kind) = 'interest=1,view=2' from product_engagement_daily where product_key = 'khach-san-a'), '';

insert into product_popularity_tags (website_id, product_type, product_key, tag, label, rank, metric)
values (:web, 'hotel', 'khach-san-a', 'most_viewed', 'Xem nhiều', 1, 2);

-- 4. Who can do what
select from pg_temp.check_sql('4.1 anon reads tag + label', 'anon', null,
  $q$select product_type, product_key, tag, label from product_popularity_tags$q$, true);
select from pg_temp.check_sql('4.2 anon cannot read the numbers', 'anon', null,
  $q$select metric from product_popularity_tags$q$, false);
select from pg_temp.check_sql('4.3 anon cannot read daily counts', 'anon', null,
  $q$select * from product_engagement_daily$q$, false);
select from pg_temp.check_sql('4.4 anon cannot read visitor hashes', 'anon', null,
  $q$select * from product_engagement_seen$q$, false);
select from pg_temp.check_sql('4.5 anon cannot call the counter', 'anon', null,
  $q$select record_product_engagement('00000000-0000-4000-8000-000000000003', 'hotel', 'x', 'view', 'cccccccccccccccccccccccc')$q$, false);
select from pg_temp.check_sql('4.6 anon cannot write tags', 'anon', null,
  $q$insert into product_popularity_tags (website_id, product_type, product_key, tag, label, rank, metric) values ('00000000-0000-4000-8000-000000000003', 'hotel', 'gia', 'most_booked', 'Giả', 1, 99)$q$, false);
select from pg_temp.check_sql('4.7 staff with lead access reads daily counts', 'authenticated', :sale,
  $q$select * from product_engagement_daily$q$, true);
select from pg_temp.check_sql('4.8 staff without lead access reads nothing', 'authenticated', :mkt,
  $q$select * from product_engagement_daily$q$, false);
select from pg_temp.check_sql('4.9 staff cannot write counts', 'authenticated', :admin,
  $q$update product_engagement_daily set visitors = 999$q$, false);
select from pg_temp.check_sql('4.10 staff cannot read visitor hashes', 'authenticated', :admin,
  $q$select * from product_engagement_seen$q$, false);
select from pg_temp.check_sql('4.11 authenticated cannot call the counter', 'authenticated', :admin,
  $q$select record_product_engagement('00000000-0000-4000-8000-000000000003', 'hotel', 'x', 'view', 'cccccccccccccccccccccccc')$q$, false);
select from pg_temp.check_sql('4.12 service role counts', 'service_role', null,
  $q$select record_product_engagement('00000000-0000-4000-8000-000000000003', 'hotel', 'x', 'view', 'cccccccccccccccccccccccc')$q$, true);
select from pg_temp.check_sql('4.13 service role writes tags', 'service_role', null,
  $q$delete from product_popularity_tags where product_key = 'khach-san-a'$q$, true);

-- 5. Settings
insert into results select '5.1 11 product_tags settings', count(*) = 11, count(*)::text from setting_definitions where key like 'product\_tags.%';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'product_popularity: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'product_popularity: OK'
