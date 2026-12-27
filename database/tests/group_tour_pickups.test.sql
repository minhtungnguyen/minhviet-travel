-- group_tour_pickups.test.sql
-- RLS + constraint tests for migrations/0062_group_tour_pickups.sql, policies/0044
-- and seeds/0069. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('62626262-0000-4000-8000-000000000001', 'ceo@test.local'),
  ('62626262-0000-4000-8000-000000000002', 'sanpham@test.local'),
  ('62626262-0000-4000-8000-000000000003', 'bientap@test.local'),
  ('62626262-0000-4000-8000-000000000004', 'admin@test.local'),
  ('62626262-0000-4000-8000-000000000005', 'khongquyen@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '62626262-%';
insert into user_roles (user_profile_id, role_id)
select '62626262-0000-4000-8000-000000000001'::uuid, id from roles where key = 'CEO' union all
select '62626262-0000-4000-8000-000000000002'::uuid, id from roles where key = 'PRODUCT' union all
select '62626262-0000-4000-8000-000000000003'::uuid, id from roles where key = 'CONTENT_EDITOR' union all
select '62626262-0000-4000-8000-000000000004'::uuid, id from roles where key = 'ADMIN';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '62626262-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;

-- Seed 0069 checked before the fake rows.
insert into results select 'seed: areas and places exist', count(*) = 13, count(*)::text from pickup_areas;
insert into results select 'seed: some tours got pickup points', count(*) > 0, count(*)::text from group_tour_pickups;
insert into results
select 'seed: every named place was found', count(*) = 0, count(*)::text from group_tour_pickups g
where g.place_id is null and g.kind in ('BORDER');

insert into pickup_areas (id, website_id, name, slug) values
  ('6a000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Vùng Một', 'vung-mot'),
  ('6a000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'Vùng Hai', 'vung-hai'),
  ('6a000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'Vùng Ẩn', 'vung-an');
update pickup_areas set is_active = false where slug = 'vung-an';
insert into pickup_places (id, area_id, kind, name) values
  ('6b000000-0000-4000-8000-000000000001', '6a000000-0000-4000-8000-000000000001', 'FIXED', 'Điểm Một'),
  ('6b000000-0000-4000-8000-000000000002', '6a000000-0000-4000-8000-000000000002', 'FIXED', 'Điểm Hai');
insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status) values
  ('6c000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'don-live', 'Live', 'T', 2, 1, 'X', 'PUBLISHED'),
  ('6c000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'don-nhap', 'Nháp', 'T', 2, 1, 'X', 'DRAFT');
insert into group_tour_pickups (id, tour_id, area_id, place_id, kind, time_mode, pickup_time, adjust_type, amount_adult) values
  ('6d000000-0000-4000-8000-000000000001', '6c000000-0000-4000-8000-000000000001', '6a000000-0000-4000-8000-000000000001', '6b000000-0000-4000-8000-000000000001', 'FIXED', 'EXACT', '22:00', 'DISCOUNT', 400000),
  ('6d000000-0000-4000-8000-000000000002', '6c000000-0000-4000-8000-000000000002', '6a000000-0000-4000-8000-000000000002', '6b000000-0000-4000-8000-000000000002', 'FIXED', 'EXACT', '05:00', 'NONE', null);
insert into group_tour_pickup_costs (pickup_id, delta_adult) values ('6d000000-0000-4000-8000-000000000001', -350000);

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

-- Shape
create or replace function pg_temp.pick(cols text, vals text) returns text language sql as $$
  select 'insert into group_tour_pickups (tour_id, area_id, kind, ' || cols || ') values (''6c000000-0000-4000-8000-000000000002'', ''6a000000-0000-4000-8000-000000000001'', ''FIXED'', ' || vals || ')'
$$;
select from pg_temp.check_sql('unknown time and price may stay empty', 'postgres', null, pg_temp.pick('position', '1'), true);
select from pg_temp.check_sql('exact time needs a time', 'postgres', null, pg_temp.pick('time_mode', '''EXACT'''), false);
select from pg_temp.check_sql('unknown time cannot carry a time', 'postgres', null, pg_temp.pick('pickup_time', '''05:00'''), false);
select from pg_temp.check_sql('discount needs an amount', 'postgres', null, pg_temp.pick('adjust_type', '''DISCOUNT'''), false);
select from pg_temp.check_sql('amount without direction refused', 'postgres', null, pg_temp.pick('adjust_type, amount_adult', '''NONE'', 100000'), false);
select from pg_temp.check_sql('group surcharge has one amount', 'postgres', null, pg_temp.pick('adjust_type, adjust_unit, amount_adult, amount_child', '''SURCHARGE'', ''PER_GROUP'', 200000, 100000'), false);
select from pg_temp.check_sql('group surcharge accepted', 'postgres', null, pg_temp.pick('adjust_type, adjust_unit, amount_adult', '''SURCHARGE'', ''PER_GROUP'', 200000'), true);
select from pg_temp.check_sql('place of another area refused', 'postgres', null, pg_temp.pick('place_id', '''6b000000-0000-4000-8000-000000000002'''), false);
select from pg_temp.check_sql('used place cannot change area', 'postgres', null,
  $q$update pickup_places set area_id = '6a000000-0000-4000-8000-000000000002' where id = '6b000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('duplicate place name refused', 'postgres', null,
  $q$insert into pickup_places (area_id, kind, name) values ('6a000000-0000-4000-8000-000000000001', 'FIXED', ' điểm một ')$q$, false);
select from pg_temp.check_sql('used area cannot be deleted', 'postgres', null,
  $q$delete from pickup_areas where id = '6a000000-0000-4000-8000-000000000001'$q$, false);

-- Visitor
select from pg_temp.check_sql('anon reads points of a live tour', 'anon', null, $q$select * from group_tour_pickups where tour_id = '6c000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('anon does not see points of a draft', 'anon', null, $q$select * from group_tour_pickups where tour_id = '6c000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('anon reads active areas', 'anon', null, $q$select id, name, slug from pickup_areas where slug = 'vung-mot'$q$, true);
select from pg_temp.check_sql('anon does not see hidden areas', 'anon', null, $q$select id, name, slug from pickup_areas where slug = 'vung-an'$q$, false);
select from pg_temp.check_sql('anon reads places', 'anon', null, 'select id, name, address from pickup_places', true);
select from pg_temp.check_sql('anon cannot read who edited a place', 'anon', null, 'select updated_by from pickup_places', false);
select from pg_temp.check_sql('anon cannot read pickup costs', 'anon', null, 'select * from group_tour_pickup_costs', false);
select from pg_temp.check_sql('anon cannot write points', 'anon', null, 'update group_tour_pickups set position = 9', false);
select from pg_temp.check_sql('anon cannot write areas', 'anon', null, $q$update pickup_areas set name = 'Hack'$q$, false);
select from pg_temp.check_sql('signed-in without rights cannot write points', 'authenticated', '62626262-0000-4000-8000-000000000005', 'update group_tour_pickups set position = 9', false);
select from pg_temp.check_sql('signed-in without rights cannot add areas', 'authenticated', '62626262-0000-4000-8000-000000000005',
  $q$insert into pickup_areas (website_id, name, slug) values ('00000000-0000-4000-8000-000000000003', 'Lạ', 'la')$q$, false);

-- Editor (manage, no publish): drafts only
select from pg_temp.check_sql('editor edits points of a draft', 'authenticated', '62626262-0000-4000-8000-000000000003',
  $q$update group_tour_pickups set note = 'x' where id = '6d000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('editor cannot edit points of a live tour', 'authenticated', '62626262-0000-4000-8000-000000000003',
  $q$update group_tour_pickups set note = 'x' where id = '6d000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('editor cannot delete points of a live tour', 'authenticated', '62626262-0000-4000-8000-000000000003',
  $q$delete from group_tour_pickups where id = '6d000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('editor cannot rename a place used by a live tour', 'authenticated', '62626262-0000-4000-8000-000000000003',
  $q$update pickup_places set name = 'Khác' where id = '6b000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('editor renames a place used by drafts only', 'authenticated', '62626262-0000-4000-8000-000000000003',
  $q$update pickup_places set name = 'Khác' where id = '6b000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('editor adds a place', 'authenticated', '62626262-0000-4000-8000-000000000003',
  $q$insert into pickup_places (area_id, kind, name) values ('6a000000-0000-4000-8000-000000000001', 'STATION', 'Bến mới')$q$, true);
select from pg_temp.check_sql('nobody deletes a place', 'authenticated', '62626262-0000-4000-8000-000000000001', 'delete from pickup_places', false);

-- Publish right
select from pg_temp.check_sql('ceo edits points of a live tour', 'authenticated', '62626262-0000-4000-8000-000000000001',
  $q$update group_tour_pickups set note = 'x' where id = '6d000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('ceo renames a place used by a live tour', 'authenticated', '62626262-0000-4000-8000-000000000001',
  $q$update pickup_places set name = 'Khác' where id = '6b000000-0000-4000-8000-000000000001'$q$, true);

-- Giá vốn
select from pg_temp.check_sql('ceo reads pickup costs', 'authenticated', '62626262-0000-4000-8000-000000000001', 'select * from group_tour_pickup_costs', true);
select from pg_temp.check_sql('ceo writes pickup costs', 'authenticated', '62626262-0000-4000-8000-000000000001',
  $q$insert into group_tour_pickup_costs (pickup_id, delta_adult) values ('6d000000-0000-4000-8000-000000000002', 50000)$q$, true);
select from pg_temp.check_sql('product cannot read pickup costs', 'authenticated', '62626262-0000-4000-8000-000000000002', 'select * from group_tour_pickup_costs', false);
select from pg_temp.check_sql('product cannot write pickup costs', 'authenticated', '62626262-0000-4000-8000-000000000002',
  $q$insert into group_tour_pickup_costs (pickup_id, delta_adult) values ('6d000000-0000-4000-8000-000000000002', 1)$q$, false);
select from pg_temp.check_sql('admin cannot read pickup costs', 'authenticated', '62626262-0000-4000-8000-000000000004', 'select * from group_tour_pickup_costs', false);
select from pg_temp.check_sql('catalogue guard not executable', 'authenticated', '62626262-0000-4000-8000-000000000001', 'select pickup_catalogue_guard_live()', false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'group tour pickup tests failed'; end if;
end $$;
