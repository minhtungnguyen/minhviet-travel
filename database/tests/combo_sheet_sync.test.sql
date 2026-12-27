-- combo_sheet_sync.test.sql
-- Tests for migrations/0058 + policies/0039 (on top of 0057/0038/0067). Throw-away local Postgres only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
\pset footer off

insert into auth.users (id, email) values
  ('58000000-0000-4000-8000-0000000000a1', 'product@sync.test.local'),
  ('58000000-0000-4000-8000-0000000000a2', 'booking@sync.test.local'),
  ('58000000-0000-4000-8000-0000000000a3', 'sales@sync.test.local'),
  ('58000000-0000-4000-8000-0000000000a4', 'writer@sync.test.local')
on conflict do nothing;
insert into user_profiles (id, display_name, account_status) values
  ('58000000-0000-4000-8000-0000000000a1', 'P', 'ACTIVE'), ('58000000-0000-4000-8000-0000000000a2', 'B', 'ACTIVE'),
  ('58000000-0000-4000-8000-0000000000a3', 'S', 'ACTIVE'), ('58000000-0000-4000-8000-0000000000a4', 'W', 'ACTIVE')
on conflict (id) do update set account_status = 'ACTIVE';

insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '58000000-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated, service_role;
create temp table who (who text, uid text);
insert into who values ('product', '58000000-0000-4000-8000-0000000000a1'), ('booking', '58000000-0000-4000-8000-0000000000a2'),
  ('sales', '58000000-0000-4000-8000-0000000000a3'), ('writer', '58000000-0000-4000-8000-0000000000a4');
insert into user_roles (user_profile_id, role_id)
select w.uid::uuid, r.id from who w join roles r on r.key = case w.who when 'product' then 'PRODUCT' when 'booking' then 'BOOKING' when 'sales' then 'SALES' else 'CONTENT_WRITER' end
on conflict do nothing;

create or replace function pg_temp.t(label text, role_name text, who_name text, sql text, expect_ok boolean, keep boolean default false)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce((select uid from who where who = who_name), ''), true);
    execute format('set local role %I', role_name);
    execute sql;
    get diagnostics n = row_count;
    reset role;
    if not keep then raise exception 'rollback-ok'; end if;
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  insert into results values (label, (err is null and coalesce(n, 0) > 0) = expect_ok, coalesce(err, 'ok rows=' || n));
end $$;
create or replace function pg_temp.eq(label text, got text, want text) returns void language sql as
$$ insert into results values (label, got is not distinct from want, format('got %s want %s', got, want)) $$;

-- Fixtures: a live combo with an open, a hidden and a full date.
\set live '''c5700000-0000-4000-8000-000000000001'''
update combos set status = 'PUBLISHED' where id = :live;
insert into combo_departures (id, combo_id, departure_date, return_date, outbound_code, return_code, prices, is_open) values
  ('58000000-0000-4000-8000-0000000000d1', :live, '2027-01-05', '2027-01-08', '9G2501', '9G2500', '{"h3":{"adult":4690000}}', true),
  ('58000000-0000-4000-8000-0000000000d2', :live, '2027-01-06', '2027-01-09', '9G2501', '9G2500', '{}', false);
insert into combo_departure_seats (departure_id, seats_left) values ('58000000-0000-4000-8000-0000000000d1', 30), ('58000000-0000-4000-8000-0000000000d2', 5);

-- Who may choose the sheet
select from pg_temp.t('product switches the sheet on', 'authenticated', 'product', $q$update combos set sheet_id = 'abcdefghijklmnopqrstuvwxyz', sheet_sync = true where id = 'c5700000-0000-4000-8000-000000000001'$q$, true, true);
select from pg_temp.t('booking cannot choose a sheet, even for a draft', 'authenticated', 'booking', $q$update combos set sheet_id = 'abcdefghijklmnopqrstuvwxyz' where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('booking cannot change the price rule', 'authenticated', 'booking', $q$update combos set price_sync = 'ALL' where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('booking still edits a draft', 'authenticated', 'booking', $q$update combos set name = 'Combo thử' where id = 'c5700000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.t('on without a sheet refused', 'postgres', null, $q$update combos set sheet_sync = true where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('a full link is not an id', 'postgres', null, $q$update combos set sheet_id = 'https://docs.google.com/spreadsheets/d/x' where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('anon cannot read the sheet id', 'anon', null, $q$select sheet_id from combos$q$, false);
select from pg_temp.t('anon cannot read sync results', 'anon', null, $q$select sheet_error, sheet_result from combos$q$, false);
select from pg_temp.t('anon still reads the combo', 'anon', null, $q$select name from combos$q$, true);

-- Who may run it
select from pg_temp.t('anon cannot sync', 'anon', null, $q$select sync_combo_schedule('c5700000-0000-4000-8000-000000000001', '[]', now(), '{}')$q$, false);
select from pg_temp.t('staff cannot sync directly', 'authenticated', 'product', $q$select sync_combo_schedule('c5700000-0000-4000-8000-000000000001', '[]', now(), '{}')$q$, false);

-- Waiting list written before the reading below
insert into combo_imports (id, combo_id, source_kind, source_name, created_at, changes) values
  ('58000000-0000-4000-8000-0000000000e1', :live, 'GOOGLE_SHEET', 'sheet', now() - interval '1 minute',
   '[{"key":"a","kinds":["PRICE"],"row":{"departureDate":"2027-01-05","returnDate":"2027-01-08","outboundCode":"9G2501","returnCode":"9G2500","seats":30,"prices":{"h3":{"adult":4990000}}}}]');

update combos set sheet_error = 'x', sheet_alerted_at = now() where id = :live;
select from pg_temp.t('one reading: seats, new date, hidden date, stale price', 'service_role', null, $q$select sync_combo_schedule('c5700000-0000-4000-8000-000000000001', '[
  {"do":["SEATS"],"row":{"departureDate":"2027-01-05","returnDate":"2027-01-08","outboundCode":"9G2501","returnCode":"9G2500","seats":4}},
  {"do":["PRICE"],"row":{"departureDate":"2027-01-05","returnDate":"2027-01-08","outboundCode":"9G2501","returnCode":"9G2500","prices":{"h3":{"adult":1000000}}},"before":{"prices":{"h3":{"adult":4000000}}}},
  {"do":["SEATS","TIME","PRICE"],"row":{"departureDate":"2027-01-06","returnDate":"2027-01-09","outboundCode":"9G2501","outboundTime":"08:00","returnCode":"9G2500","seats":9,"prices":{"h3":{"adult":4500000}}},"before":{"prices":{}}},
  {"do":["INSERT"],"row":{"departureDate":"2027-02-01","returnDate":"2027-02-04","outboundCode":"9G2501","returnCode":"9G2500","seats":12,"prices":{"h3":{"adult":5000000}}}},
  {"do":["INSERT"],"row":{"departureDate":"2027-01-05","returnDate":"2027-01-08","outboundCode":"9G2501","returnCode":"9G2500","seats":99,"prices":{}}},
  {"do":["SEATS"],"row":{"departureDate":"2030-01-01","returnDate":"2030-01-02","outboundCode":"X1","returnCode":"","seats":1}}
]', now(), '{"rows":4}')$q$, true, true);
create or replace function pg_temp.dep(d date) returns text language sql as
$$ select concat_ws(' ', x.is_open, x.availability, s.seats_left, x.prices->'h3'->>'adult', x.outbound_time) from combo_departures x join combo_departure_seats s on s.departure_id = x.id where x.departure_date = d and x.combo_id = 'c5700000-0000-4000-8000-000000000001' $$;
select from pg_temp.eq('seats in, a price that moved meanwhile kept', pg_temp.dep('2027-01-05'), 't LIMITED 4 4690000');
select from pg_temp.eq('hidden date stays hidden', pg_temp.dep('2027-01-06'), 'f LIMITED 9 4500000 08:00');
select from pg_temp.eq('new date is on sale', pg_temp.dep('2027-02-01'), 't OPEN 12 5000000');
select from pg_temp.eq('success clears the error', (select concat_ws(' ', sheet_error, sheet_alerted_at, sheet_result->>'rows', seats_checked_at is not null, sheet_checked_at is not null) from combos where id = :live), '4 t t');
select from pg_temp.t('unknown combo refused', 'service_role', null, $q$select sync_combo_schedule(gen_random_uuid(), '[]', now(), '{}')$q$, false);

-- Approving the waiting price afterwards
create temp table before_check as select seats_checked_at from combos where id = :live;
select from pg_temp.t('product approves the waiting price', 'authenticated', 'product', $q$select apply_combo_import('58000000-0000-4000-8000-0000000000e1', '{a}')$q$, true, true);
select from pg_temp.eq('new price, newer seats kept', pg_temp.dep('2027-01-05'), 't LIMITED 4 4990000');
select from pg_temp.eq('the seat check is not put back in time', (select (c.seats_checked_at = b.seats_checked_at)::text from combos c, before_check b where c.id = :live), 'true');

select case when ok then 'PASS' else 'FAIL' end as r, label, detail from results order by ok, label;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'combo_sheet_sync: % FAIL', (select count(*) from results where not ok); end if; end $$;
