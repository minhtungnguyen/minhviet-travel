-- group_tours.test.sql
-- RLS + publish-guard tests for migrations/0031_group_tours.sql,
-- policies/0017_group_tours_policies.sql and seeds/0024_group_tours.sql.
-- Run on a throw-away local Postgres (database/tests/run.sh on the RBAC
-- branch, or scripts/db/test-group-tours.sh). Never on a real database.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-000000000001', 'marketing@test.local'),
  ('11111111-1111-4111-8111-000000000002', 'operation@test.local'),
  ('11111111-1111-4111-8111-000000000003', 'sales@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('11111111-1111-4111-8111-000000000001', 'MKT', 'ACTIVE'),
  ('11111111-1111-4111-8111-000000000002', 'OPS', 'ACTIVE'),
  ('11111111-1111-4111-8111-000000000003', 'SALES', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '11111111-1111-4111-8111-000000000001'::uuid, id from roles where key = 'MARKETING' union all
select '11111111-1111-4111-8111-000000000002'::uuid, id from roles where key = 'OPERATION' union all
select '11111111-1111-4111-8111-000000000003'::uuid, id from roles where key = 'SALES';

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
  -- A denial is either an error or RLS silently matching 0 rows.
  insert into results values (label, (err is null and n > 0) = expect_ok, coalesce(err, 'ok rows=' || n));
end $$;

-- Seed loaded
insert into results select 'seed: 37 tours (10 international, 27 domestic), 29 published', count(*) = 37 and count(*) filter (where status = 'PUBLISHED') = 29 and count(*) filter (where market = 'DOMESTIC') = 27, count(*)::text from group_tours;
-- A draft to check that anon never sees drafts or their dates.
update group_tours set status = 'DRAFT' where id = 'a7900000-0000-4000-8000-000000000005';
insert into results select 'seed: 100 departures', count(*) = 100, count(*)::text from group_tour_departures;
insert into results select 'seed: 27 tours repeat daily/weekly', count(*) = 27, count(*)::text from group_tours where recurrence is not null;

-- Anonymous visitor
select from pg_temp.check_sql('anon reads published tours', 'anon', null, 'select id, name, gallery from group_tours', true);
select from pg_temp.check_sql('anon reads every column the public site selects', 'anon', null,
  'select id, market, code, slug, name, route, summary, duration_days, duration_nights, departure_cities, region, countries, destinations, themes, transport_modes, carrier, transport_legs, transport_note, hotel_stars_min, hotel_stars_max, hotel_note, group_size_note, single_supplement_note, recurrence, price_options, highlights, itinerary, includes, excludes, child_policy, notes, cancellation_policy, gallery, is_featured, position, status, seo_title, seo_description, updated_at from group_tours', true);
select from pg_temp.check_sql('anon reads every departure column the public site selects', 'anon', null,
  'select id, tour_id, departure_date, return_date, price_adult, price_child, price_child_note, price_infant, price_infant_note, single_supplement, seats_total, seats_available, status, note from group_tour_departures', true);
select from pg_temp.check_sql('anon cannot read internal_note', 'anon', null, 'select internal_note from group_tours', false);
select from pg_temp.check_sql('anon cannot read source_ref', 'anon', null, 'select source_ref from group_tours', false);
select from pg_temp.check_sql('anon cannot see the draft (US)', 'anon', null,
  $q$select id from group_tours where slug like 'my-dong-tay%'$q$, false);
select from pg_temp.check_sql('anon reads departures of published tours', 'anon', null, 'select departure_date, price_adult from group_tour_departures', true);
select from pg_temp.check_sql('anon cannot read departures of the draft', 'anon', null,
  $q$select d.id from group_tour_departures d where d.tour_id = 'a7900000-0000-4000-8000-000000000005'$q$, false);
select from pg_temp.check_sql('anon cannot insert a tour', 'anon', null,
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region)
     values ('00000000-0000-4000-8000-000000000003','DOMESTIC','x','X','Y',2,1,'Miền Bắc')$q$, false);
select from pg_temp.check_sql('anon cannot add a date', 'anon', null,
  $q$insert into group_tour_departures (tour_id, departure_date) select id, '2027-12-01' from group_tours limit 1$q$, false);

-- OPERATION: manage, not publish
select from pg_temp.check_sql('operation creates a draft', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region)
     values ('00000000-0000-4000-8000-000000000003','DOMESTIC','ha-long','Hạ Long','Y',2,1,'Miền Bắc')$q$, true);
select from pg_temp.check_sql('operation cannot insert as PUBLISHED', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$insert into group_tours (website_id, market, slug, name, summary, duration_days, duration_nights, region, status)
     values ('00000000-0000-4000-8000-000000000003','DOMESTIC','ha-long','Hạ Long','Y',2,1,'Miền Bắc','PUBLISHED')$q$, false);
select from pg_temp.check_sql('operation cannot edit a live tour', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$update group_tours set name = 'Hack' where slug like 'dai-loan%'$q$, false);
select from pg_temp.check_sql('operation cannot change dates of a live tour', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$update group_tour_departures set price_adult = 1 where tour_id = (select id from group_tours where slug like 'dai-loan%')$q$, false);
select from pg_temp.check_sql('operation edits dates of a draft', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$insert into group_tour_departures (tour_id, departure_date) values ('a7900000-0000-4000-8000-000000000005', '2027-06-01')$q$, true);
select from pg_temp.check_sql('operation cannot publish the draft', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$update group_tours set status = 'PUBLISHED' where id = 'a7900000-0000-4000-8000-000000000005'$q$, false);

-- MARKETING: full rights
select from pg_temp.check_sql('marketing edits a live tour', 'authenticated', '11111111-1111-4111-8111-000000000001',
  $q$update group_tours set summary = 'Mới' where slug like 'dai-loan%'$q$, true);
select from pg_temp.check_sql('marketing changes dates of a live tour', 'authenticated', '11111111-1111-4111-8111-000000000001',
  $q$update group_tour_departures set seats_available = 5 where tour_id = (select id from group_tours where slug like 'dai-loan%')$q$, true);

-- SALES: read only
select from pg_temp.check_sql('sales reads internal notes', 'authenticated', '11111111-1111-4111-8111-000000000003',
  'select internal_note from group_tours', true);
select from pg_temp.check_sql('sales cannot edit', 'authenticated', '11111111-1111-4111-8111-000000000003',
  $q$update group_tours set summary = 'x' where id = 'a7900000-0000-4000-8000-000000000005'$q$, false);

-- Helper functions are not callable by anon
select from pg_temp.check_sql('write check not executable by anon', 'anon', null,
  $q$select group_tour_departure_write_allowed('a7900000-0000-4000-8000-000000000005')$q$, false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'group tour tests failed'; end if;
end $$;
