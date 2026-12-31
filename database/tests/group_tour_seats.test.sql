-- group_tour_seats.test.sql
-- Tests for migrations/0072, 0073 and 0083, policies/0052, 0053 and 0057. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('72727272-0000-4000-8000-000000000001', 'ketoan@test.local'),
  ('72727272-0000-4000-8000-000000000002', 'marketing@test.local'),
  ('72727272-0000-4000-8000-000000000003', 'admin@test.local'),
  ('72727272-0000-4000-8000-000000000004', 'sale@test.local'),
  ('72727272-0000-4000-8000-000000000005', 'sanpham@test.local'),
  ('72727272-0000-4000-8000-000000000006', 'giamdoc@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '72727272-%';
insert into user_roles (user_profile_id, role_id)
select v.id::uuid, r.id from (values
  ('72727272-0000-4000-8000-000000000001', 'ACCOUNTANT'),
  ('72727272-0000-4000-8000-000000000002', 'MARKETING'),
  ('72727272-0000-4000-8000-000000000003', 'ADMIN'),
  ('72727272-0000-4000-8000-000000000004', 'SALES'),
  ('72727272-0000-4000-8000-000000000005', 'PRODUCT'),
  ('72727272-0000-4000-8000-000000000006', 'CEO')) v(id, role_key)
join roles r on r.key = v.role_key;
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '72727272-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated, service_role;

-- Runs one statement as a person, then undoes it. ok = it worked and touched at least one row.
create or replace function pg_temp.check_sql(label text, role_name text, who int, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', case when who is null then '' else '72727272-0000-4000-8000-00000000000' || who end, true);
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

insert into suppliers (id, website_id, code, full_name, service_types) values
  ('73000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'GIC', 'Công ty Giả C', array['GROUP_TOUR']),
  ('73000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'GID', 'Công ty Giả D', array['GROUP_TOUR']);
insert into supplier_price_sheets (id, website_id, supplier_id, category_key, sheet_id) values
  ('74000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '73000000-0000-4000-8000-000000000001', 'GROUP_TOUR', 'FAKE_sheet_id_00000000011'),
  ('74000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '73000000-0000-4000-8000-000000000002', 'GROUP_TOUR', 'FAKE_sheet_id_00000000012');
insert into group_tours (id, website_id, market, slug, name, summary, region, duration_days, duration_nights, status, supplier_id) values
  ('75000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'thu-cho-1', 'Tour thử 1', 'Thử', 'Thử', 5, 4, 'PUBLISHED', '73000000-0000-4000-8000-000000000001'),
  ('75000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'thu-cho-2', 'Tour thử 2', 'Thử', 'Thử', 5, 4, 'DRAFT', '73000000-0000-4000-8000-000000000001');
insert into group_tour_sheet_links (tour_id, price_sheet_id, program_key, program_name) values ('75000000-0000-4000-8000-000000000001', '74000000-0000-4000-8000-000000000001', 'a', 'A');
insert into group_tour_seats (tour_id, departure_date, status, seats_total, seats_left, source_text, checked_at) values
  ('75000000-0000-4000-8000-000000000001', '2027-02-01', 'OPEN', 25, 15, '10/25', now()),
  ('75000000-0000-4000-8000-000000000002', '2027-02-01', 'FULL', 25, null, 'FULL', now());

-- Customers --------------------------------------------------------------------------
select from pg_temp.check_sql('anon reads the status', 'anon', null, $$select tour_id, departure_date, status, checked_at from group_tour_seats$$, true);
select from pg_temp.check_sql('anon never reads the number left', 'anon', null, $$select seats_left from group_tour_seats$$, false);
select from pg_temp.check_sql('anon never reads the total', 'anon', null, $$select seats_total from group_tour_seats$$, false);
select from pg_temp.check_sql('anon never reads the wording', 'anon', null, $$select source_text from group_tour_seats$$, false);
select from pg_temp.check_sql('anon: nothing of a draft', 'anon', null, $$select status from group_tour_seats where tour_id = '75000000-0000-4000-8000-000000000002'$$, false);
select from pg_temp.check_sql('anon: links', 'anon', null, $$select 1 from group_tour_sheet_links$$, false);

-- Staff ------------------------------------------------------------------------------
select from pg_temp.check_sql('SALES reads the numbers', 'authenticated', 4, $$select seats_left from group_tour_seats$$, true);
select from pg_temp.check_sql('SALES sees no link', 'authenticated', 4, $$select 1 from group_tour_sheet_links$$, false);
select from pg_temp.check_sql('ACCOUNTANT reads links', 'authenticated', 1, $$select 1 from group_tour_sheet_links$$, true);
select from pg_temp.check_sql('nobody writes seats by hand', 'authenticated', 6, $$update group_tour_seats set status = 'OPEN'$$, false);
select from pg_temp.check_sql('CEO links a tour', 'authenticated', 6,
  $$insert into group_tour_sheet_links (tour_id, price_sheet_id, program_key, program_name) values ('75000000-0000-4000-8000-000000000002', '74000000-0000-4000-8000-000000000001', 'b', 'B')$$, true);
select from pg_temp.check_sql('CEO changes the programme (upsert)', 'authenticated', 6,
  $$insert into group_tour_sheet_links (tour_id, price_sheet_id, program_key, program_tab, program_name) values ('75000000-0000-4000-8000-000000000001', '74000000-0000-4000-8000-000000000001', 'b', null, 'B')
    on conflict (tour_id) do update set tour_id = excluded.tour_id, price_sheet_id = excluded.price_sheet_id, program_key = excluded.program_key, program_tab = excluded.program_tab, program_name = excluded.program_name$$, true);
select from pg_temp.check_sql('CEO ends a link', 'authenticated', 6, $$delete from group_tour_sheet_links$$, true);
select from pg_temp.check_sql('PRODUCT cannot link', 'authenticated', 5,
  $$insert into group_tour_sheet_links (tour_id, price_sheet_id, program_key, program_name) values ('75000000-0000-4000-8000-000000000002', '74000000-0000-4000-8000-000000000001', 'b', 'B')$$, false);
select from pg_temp.check_sql('table of another supplier refused', 'authenticated', 6,
  $$insert into group_tour_sheet_links (tour_id, price_sheet_id, program_key, program_name) values ('75000000-0000-4000-8000-000000000002', '74000000-0000-4000-8000-000000000002', 'b', 'B')$$, false);
select from pg_temp.check_sql('server saves seats', 'service_role', null,
  $$insert into group_tour_seats (tour_id, departure_date, status, source_text, checked_at) values ('75000000-0000-4000-8000-000000000001', '2027-02-08', 'PAUSED', 'TẠM FULL', now())$$, true);

-- "Giữ như web" (migrations/0073) -----------------------------------------------------
select from pg_temp.check_sql('CEO keeps a web price', 'authenticated', 6, $$update group_tour_sheet_links set kept = '{"2027-02-01": 9000000}'$$, true);
select from pg_temp.check_sql('SALES cannot', 'authenticated', 4, $$update group_tour_sheet_links set kept = '{}'$$, false);
select from pg_temp.check_sql('PRODUCT cannot', 'authenticated', 5, $$update group_tour_sheet_links set kept = '{}'$$, false);
select from pg_temp.check_sql('kept is an object', 'authenticated', 6, $$update group_tour_sheet_links set kept = '[]'$$, false);

-- Many rows, one tour (migrations/0083) ------------------------------------------------
select from pg_temp.check_sql('CEO adds a row', 'authenticated', 6, $$update group_tour_sheet_links set also = '[{"key": "b", "name": "B"}]'$$, true);
select from pg_temp.check_sql('CEO links with rows', 'authenticated', 6,
  $$insert into group_tour_sheet_links (tour_id, price_sheet_id, program_key, program_name, also) values ('75000000-0000-4000-8000-000000000002', '74000000-0000-4000-8000-000000000001', 'b', 'B', '[{"key": "c", "name": "C"}]')$$, true);
select from pg_temp.check_sql('SALES cannot add a row', 'authenticated', 4, $$update group_tour_sheet_links set also = '[]'$$, false);
select from pg_temp.check_sql('PRODUCT cannot add a row', 'authenticated', 5, $$update group_tour_sheet_links set also = '[]'$$, false);
select from pg_temp.check_sql('anon cannot read rows', 'anon', null, $$select also from group_tour_sheet_links$$, false);
select from pg_temp.check_sql('also is a list', 'authenticated', 6, $$update group_tour_sheet_links set also = '{}'$$, false);

-- Another supplier: link and seats go.
update group_tours set name = 'Tour thử 1b' where id = '75000000-0000-4000-8000-000000000001';
select from pg_temp.is('other edits keep the link', (select count(*)::text from group_tour_sheet_links), '1');
update group_tours set supplier_id = '73000000-0000-4000-8000-000000000002' where id = '75000000-0000-4000-8000-000000000001';
select from pg_temp.is('another supplier ends the link', (select count(*)::text from group_tour_sheet_links), '0');
select from pg_temp.is('and forgets the seats', (select count(*)::text from group_tour_seats where tour_id = '75000000-0000-4000-8000-000000000001'), '0');

select case when ok then 'PASS' else 'FAIL' end as result, label, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'group tour seats tests failed'; end if;
end $$;
