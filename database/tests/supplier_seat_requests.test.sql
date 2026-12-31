-- supplier_seat_requests.test.sql
-- Tests for migrations/0084, policies/0058. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('84848484-0000-4000-8000-000000000001', 'ketoan@test.local'),
  ('84848484-0000-4000-8000-000000000002', 'marketing@test.local'),
  ('84848484-0000-4000-8000-000000000003', 'admin@test.local'),
  ('84848484-0000-4000-8000-000000000004', 'sale@test.local'),
  ('84848484-0000-4000-8000-000000000005', 'sanpham@test.local'),
  ('84848484-0000-4000-8000-000000000006', 'giamdoc@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '84848484-%';
insert into user_roles (user_profile_id, role_id)
select v.id::uuid, r.id from (values
  ('84848484-0000-4000-8000-000000000001', 'ACCOUNTANT'),
  ('84848484-0000-4000-8000-000000000002', 'MARKETING'),
  ('84848484-0000-4000-8000-000000000003', 'ADMIN'),
  ('84848484-0000-4000-8000-000000000004', 'SALES'),
  ('84848484-0000-4000-8000-000000000005', 'PRODUCT'),
  ('84848484-0000-4000-8000-000000000006', 'CEO')) v(id, role_key)
join roles r on r.key = v.role_key;
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '84848484-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated, service_role;

-- Runs one statement as a person, then undoes it. ok = it worked and touched at least one row.
create or replace function pg_temp.check_sql(label text, role_name text, who int, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', case when who is null then '' else '84848484-0000-4000-8000-00000000000' || who end, true);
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

insert into suppliers (id, website_id, code, full_name, service_types, ask_seats) values
  ('84000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'GIE', 'Công ty Giả E', array['GROUP_TOUR'], true),
  ('84000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'GIF', 'Công ty Giả F', array['GROUP_TOUR'], false);
insert into group_tours (id, website_id, market, slug, name, summary, region, duration_days, duration_nights, status, supplier_id) values
  ('85000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'thu-hoi-1', 'Tour thử 1', 'Thử', 'Thử', 5, 4, 'PUBLISHED', '84000000-0000-4000-8000-000000000001'),
  ('85000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'thu-hoi-2', 'Tour thử 2', 'Thử', 'Thử', 5, 4, 'DRAFT', '84000000-0000-4000-8000-000000000001'),
  ('85000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'thu-hoi-3', 'Tour thử 3', 'Thử', 'Thử', 5, 4, 'PUBLISHED', '84000000-0000-4000-8000-000000000002'),
  ('85000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'thu-hoi-4', 'Tour thử 4', 'Thử', 'Thử', 5, 4, 'PUBLISHED', null);
-- The server files a customer's question.
insert into supplier_seat_requests (id, tour_id, departure_date, customers) values
  ('86000000-0000-4000-8000-000000000001', '85000000-0000-4000-8000-000000000001', current_date + 40, '[{"id": "x", "guests": "4"}]');
select from pg_temp.is('supplier comes from the tour', (select supplier_id::text from supplier_seat_requests), '84000000-0000-4000-8000-000000000001');

-- Who sees and answers ----------------------------------------------------------------
select from pg_temp.check_sql('PRODUCT reads', 'authenticated', 5, $$select seats_left, customers from supplier_seat_requests$$, true);
select from pg_temp.check_sql('SALES does not', 'authenticated', 4, $$select 1 from supplier_seat_requests$$, false);
select from pg_temp.check_sql('MARKETING does not', 'authenticated', 2, $$select 1 from supplier_seat_requests$$, false);
select from pg_temp.check_sql('anon has no table', 'anon', null, $$select 1 from supplier_seat_requests$$, false);
select from pg_temp.check_sql('PRODUCT answers', 'authenticated', 5, $$update supplier_seat_requests set status = 'OPEN', seats_left = 10$$, true);
select from pg_temp.check_sql('SALES cannot answer', 'authenticated', 4, $$update supplier_seat_requests set status = 'FULL'$$, false);
select from pg_temp.check_sql('nobody sets the 24 hours', 'authenticated', 6, $$update supplier_seat_requests set valid_until = now() + interval '9 days'$$, false);
select from pg_temp.check_sql('nobody writes the customers', 'authenticated', 6, $$update supplier_seat_requests set customers = '[]'$$, false);
select from pg_temp.check_sql('PRODUCT asks about another date', 'authenticated', 5, $$insert into supplier_seat_requests (tour_id, departure_date) values ('85000000-0000-4000-8000-000000000001', current_date + 50)$$, true);
select from pg_temp.check_sql('one open question per date', 'authenticated', 5, $$insert into supplier_seat_requests (tour_id, departure_date) values ('85000000-0000-4000-8000-000000000001', current_date + 40)$$, false);
select from pg_temp.check_sql('a tour needs a supplier', 'authenticated', 5, $$insert into supplier_seat_requests (tour_id, departure_date) values ('85000000-0000-4000-8000-000000000004', current_date + 50)$$, false);
select from pg_temp.check_sql('nobody deletes', 'authenticated', 6, $$delete from supplier_seat_requests$$, false);
select from pg_temp.check_sql('ADMIN turns asking on', 'authenticated', 3, $$update suppliers set ask_seats = true where code = 'GIF'$$, true);
select from pg_temp.check_sql('SALES cannot', 'authenticated', 4, $$update suppliers set ask_seats = true where code = 'GIF'$$, false);
select from pg_temp.check_sql('CEO adds a text list', 'authenticated', 6, $$insert into supplier_price_sheets (website_id, supplier_id, category_key, sheet_id, source_type) values ('00000000-0000-4000-8000-000000000003', '84000000-0000-4000-8000-000000000001', 'GROUP_TOUR', 'FAKE_doc_id_0000000000001', 'DOC')$$, true);

-- What customers get --------------------------------------------------------------------
create or replace function pg_temp.web(d int) returns text language sql as $$ select string_agg(status, ',') from group_tour_seat_asks() where departure_date = current_date + d $$;
select from pg_temp.check_sql('anon calls the function', 'anon', null, $$select * from group_tour_seat_asks()$$, true);
select from pg_temp.is('only the published tour of the asking supplier', (select string_agg(tour_id::text, ',') from group_tour_seat_asks() where status = 'ASK'), '85000000-0000-4000-8000-000000000001');
select from pg_temp.is('an open question says nothing', pg_temp.web(40), null);
update supplier_seat_requests set status = 'OPEN', seats_left = 10;
select from pg_temp.is('seats confirmed', pg_temp.web(40), 'OPEN');
select from pg_temp.is('for 24 hours', (select (valid_until - answered_at)::text from supplier_seat_requests), '1 day');
update supplier_seat_requests set status = 'FULL', seats_left = 10;
select from pg_temp.is('full', pg_temp.web(40), 'FULL');
select from pg_temp.is('full has no number', (select seats_left::text from supplier_seat_requests), null);
-- 25 hours later.
alter table supplier_seat_requests disable trigger supplier_seat_requests_guard;
update supplier_seat_requests set answered_at = now() - interval '25 hours';
select from pg_temp.is('full stays full', pg_temp.web(40), 'FULL');
insert into supplier_seat_requests (website_id, supplier_id, tour_id, departure_date, status, seats_left, answered_at, valid_until)
  select website_id, supplier_id, tour_id, departure_date, 'OPEN', 3, now() - interval '24 hours 1 minute', now() - interval '1 minute' from supplier_seat_requests;
select from pg_temp.is('the newest answer counts, and ran out', pg_temp.web(40), null);
delete from supplier_seat_requests where status = 'OPEN';
alter table supplier_seat_requests enable trigger supplier_seat_requests_guard;
insert into supplier_seat_requests (id, tour_id, departure_date) values ('86000000-0000-4000-8000-000000000002', '85000000-0000-4000-8000-000000000001', current_date + 41);
update supplier_seat_requests set reminded_at = now() where status = 'WAITING';
update supplier_seat_requests set asked_at = now() - interval '9 days' where status = 'WAITING';
select from pg_temp.is('asked, no answer yet: may be reminded again', (select (asked_at > now() - interval '1 minute' and reminded_at is null)::text from supplier_seat_requests where status = 'WAITING'), 'true');
update suppliers set ask_seats = false where code = 'GIE';
select from pg_temp.is('asking off: nothing left', (select count(*)::text from group_tour_seat_asks()), '0');

select case when ok then 'PASS' else 'FAIL' end as result, label, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'supplier seat requests tests failed'; end if;
end $$;
