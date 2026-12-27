-- scheduled_combos.test.sql
-- Tests for migrations/0057 + policies/0038 + seeds/0067. Throw-away local Postgres only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;
\pset footer off

insert into auth.users (id, email) values
  ('57000000-0000-4000-8000-0000000000a1', 'product@test.local'),
  ('57000000-0000-4000-8000-0000000000a2', 'booking@test.local'),
  ('57000000-0000-4000-8000-0000000000a3', 'sales@test.local'),
  ('57000000-0000-4000-8000-0000000000a4', 'writer@test.local')
on conflict do nothing;
insert into user_profiles (id, display_name, account_status) values
  ('57000000-0000-4000-8000-0000000000a1', 'P', 'ACTIVE'), ('57000000-0000-4000-8000-0000000000a2', 'B', 'ACTIVE'),
  ('57000000-0000-4000-8000-0000000000a3', 'S', 'ACTIVE'), ('57000000-0000-4000-8000-0000000000a4', 'W', 'ACTIVE')
on conflict (id) do update set account_status = 'ACTIVE';

insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '57000000-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;
create temp table who (who text, uid text);
insert into who values ('product', '57000000-0000-4000-8000-0000000000a1'), ('booking', '57000000-0000-4000-8000-0000000000a2'),
  ('sales', '57000000-0000-4000-8000-0000000000a3'), ('writer', '57000000-0000-4000-8000-0000000000a4');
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

-- Fixtures: one live combo, one draft (the two seeded ones).
\set live '''c5700000-0000-4000-8000-000000000001'''
\set draft '''c5700000-0000-4000-8000-000000000002'''
select from pg_temp.eq('seed: two draft combos', (select count(*)::text from combos where status = 'DRAFT'), '2');
update combos set status = 'PUBLISHED' where id = :live;
insert into combo_departures (id, combo_id, departure_date, return_date, outbound_code, return_code, prices) values
  ('57000000-0000-4000-8000-0000000000d1', :live, '2027-01-05', '2027-01-08', '9G2501', '9G2500', '{"h3":{"adult":4690000}}'),
  ('57000000-0000-4000-8000-0000000000d2', :draft, '2027-01-05', '2027-01-08', '9G1209', '9G1218', '{}');
insert into combo_departure_seats (departure_id, seats_left) values ('57000000-0000-4000-8000-0000000000d1', 30), ('57000000-0000-4000-8000-0000000000d2', 5);

-- Constraints
select from pg_temp.t('same day, other flight accepted', 'postgres', null, $q$insert into combo_departures (combo_id, departure_date, return_date, outbound_code, return_code) values ('c5700000-0000-4000-8000-000000000001', '2027-01-05', '2027-01-08', '9G2503', '9G2500')$q$, true);
select from pg_temp.t('same day, same flights refused', 'postgres', null, $q$insert into combo_departures (combo_id, departure_date, return_date, outbound_code, return_code) values ('c5700000-0000-4000-8000-000000000001', '2027-01-05', '2027-01-08', '9G2501', '9G2500')$q$, false);
select from pg_temp.t('return before departure refused', 'postgres', null, $q$insert into combo_departures (combo_id, departure_date, return_date) values ('c5700000-0000-4000-8000-000000000001', '2027-01-05', '2027-01-04')$q$, false);
select from pg_temp.eq('prices: text amount', combo_prices_valid('{"h3":{"adult":"4690000"}}')::text, 'false');
select from pg_temp.eq('prices: thousand forgotten', combo_prices_valid('{"h3":{"adult":469}}')::text, 'false');
select from pg_temp.eq('prices: decimal', combo_prices_valid('{"h3":{"adult":4690000.5}}')::text, 'false');
select from pg_temp.eq('prices: flat', combo_prices_valid('{"adult":4690000}')::text, 'false');
select from pg_temp.eq('prices: null', combo_prices_valid('null')::text, 'false');
select from pg_temp.eq('prices: empty = Liên hệ', combo_prices_valid('{}')::text, 'true');

-- Seats → public label
select from pg_temp.eq('30 seats = OPEN', (select availability from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), 'OPEN');
update combo_departure_seats set seats_left = 10 where departure_id = '57000000-0000-4000-8000-0000000000d1';
select from pg_temp.eq('10 seats = LIMITED', (select availability from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), 'LIMITED');
update combos set low_seat_threshold = 5 where id = :live;
select from pg_temp.eq('threshold 5 → 10 seats = OPEN', (select availability from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), 'OPEN');
update combo_departure_seats set seats_left = 0 where departure_id = '57000000-0000-4000-8000-0000000000d1';
select from pg_temp.eq('0 seats = FULL', (select availability from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), 'FULL');
update combo_departure_seats set seats_left = null where departure_id = '57000000-0000-4000-8000-0000000000d1';
select from pg_temp.eq('unknown seats = ASK', (select availability from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), 'ASK');
update combo_departure_seats set seats_left = 37 where departure_id = '57000000-0000-4000-8000-0000000000d1';

-- Public
select from pg_temp.t('anon reads a live combo', 'anon', null, $q$select name, price_classes from combos where id = 'c5700000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.t('anon does not see drafts', 'anon', null, $q$select name from combos where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('anon reads live dates', 'anon', null, $q$select prices, availability from combo_departures where combo_id = 'c5700000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.t('anon does not see dates of drafts', 'anon', null, $q$select 1 from combo_departures where combo_id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('anon cannot read seats', 'anon', null, $q$select seats_left from combo_departure_seats$q$, false);
select from pg_temp.t('anon cannot read supplier', 'anon', null, $q$select supplier_id from combos$q$, false);
select from pg_temp.t('anon cannot read internal note', 'anon', null, $q$select internal_note from combos$q$, false);
select from pg_temp.t('anon cannot read source match', 'anon', null, $q$select source_match from combos$q$, false);
select from pg_temp.t('anon cannot read imports', 'anon', null, $q$select 1 from combo_imports$q$, false);
select from pg_temp.t('anon cannot change prices', 'anon', null, $q$update combo_departures set prices = '{}'$q$, false);
select from pg_temp.t('anon cannot approve', 'anon', null, $q$select apply_combo_import(gen_random_uuid(), '{}')$q$, false);

-- Staff
select from pg_temp.t('sales sees seats', 'authenticated', 'sales', $q$select seats_left from combo_departure_seats$q$, true);
select from pg_temp.t('sales cannot edit', 'authenticated', 'sales', $q$update combos set name = 'xx' where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('writer sees nothing', 'authenticated', 'writer', $q$select 1 from combos$q$, false);
select from pg_temp.t('writer sees no seats', 'authenticated', 'writer', $q$select 1 from combo_departure_seats$q$, false);
select from pg_temp.t('booking edits a draft', 'authenticated', 'booking', $q$update combos set name = 'xx' where id = 'c5700000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.t('booking cannot edit a live combo', 'authenticated', 'booking', $q$update combos set name = 'xx' where id = 'c5700000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.t('booking cannot publish', 'authenticated', 'booking', $q$update combos set status = 'PUBLISHED' where id = 'c5700000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.t('booking cannot change a live price', 'authenticated', 'booking', $q$update combo_departures set prices = '{}' where combo_id = 'c5700000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.t('booking cannot change live seats', 'authenticated', 'booking', $q$update combo_departure_seats set seats_left = 1 where departure_id = '57000000-0000-4000-8000-0000000000d1'$q$, false);
select from pg_temp.t('product changes a live price', 'authenticated', 'product', $q$update combo_departures set prices = '{}' where combo_id = 'c5700000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.t('product publishes', 'authenticated', 'product', $q$update combos set status = 'PUBLISHED' where id = 'c5700000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.t('nobody deletes a combo', 'authenticated', 'product', $q$delete from combos$q$, false);

-- Import: booking uploads, only product approves
select from pg_temp.t('booking uploads a file for a live combo', 'authenticated', 'booking', $q$
  insert into combo_imports (id, combo_id, source_name, created_by, changes) values
  ('57000000-0000-4000-8000-0000000000e1', 'c5700000-0000-4000-8000-000000000001', 'gia.xlsx', '57000000-0000-4000-8000-0000000000a2', '[
   {"key":"new","kinds":["NEW"],"row":{"departureDate":"2027-01-06","returnDate":"2027-01-09","outboundCode":"9G2501","outboundTime":"08:55","returnCode":"9G2500","returnTime":"11:50","seats":4,"prices":{"h3":{"adult":4790000,"child":3590000}}}},
   {"key":"price","kinds":["PRICE"],"row":{"departureDate":"2027-01-05","returnDate":"2027-01-08","outboundCode":"9G2501","returnCode":"9G2500","seats":37,"prices":{"h3":{"adult":5090000}}}},
   {"key":"skip","kinds":["NEW"],"row":{"departureDate":"2027-01-07","returnDate":"2027-01-10","outboundCode":"9G2501","returnCode":"9G2500","seats":9,"prices":{}}}]')$q$, true, true);
select from pg_temp.t('booking cannot upload in another name', 'authenticated', 'booking', $q$insert into combo_imports (combo_id, source_name, created_by) values ('c5700000-0000-4000-8000-000000000001', 'x', '57000000-0000-4000-8000-0000000000a1')$q$, false);
select from pg_temp.t('booking cannot approve a live price', 'authenticated', 'booking', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e1', '{price}')$q$, false);
select from pg_temp.t('booking cannot approve with nothing ticked', 'authenticated', 'booking', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e1', '{}')$q$, false);
select from pg_temp.t('compared changes cannot be edited', 'authenticated', 'product', $q$update combo_imports set changes = '[]'$q$, false);
select from pg_temp.eq('nothing changed before approval', (select prices->'h3'->>'adult' from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), '4690000');
select from pg_temp.t('product approves two of three', 'authenticated', 'product', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e1', '{new,price}')$q$, true, true);
select from pg_temp.eq('price applied', (select prices->'h3'->>'adult' from combo_departures where id = '57000000-0000-4000-8000-0000000000d1'), '5090000');
select from pg_temp.eq('new date applied, 4 seats = LIMITED', (select availability from combo_departures where departure_date = '2027-01-06' and combo_id = :live), 'LIMITED');
select from pg_temp.eq('unticked date not applied', (select count(*)::text from combo_departures where departure_date = '2027-01-07' and combo_id = :live), '0');
select from pg_temp.eq('approver recorded', (select applied_by::text from combo_imports where id = '57000000-0000-4000-8000-0000000000e1'), '57000000-0000-4000-8000-0000000000a1');
select from pg_temp.t('cannot approve twice', 'authenticated', 'product', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e1', '{skip}')$q$, false);
insert into combo_imports (id, combo_id, source_name, created_at, changes) values
  ('57000000-0000-4000-8000-0000000000e2', :live, 'cu.xlsx', now() - interval '1 hour', '[]'),
  ('57000000-0000-4000-8000-0000000000e3', :live, 'moi.xlsx', now() + interval '1 hour', '[
    {"key":"gone","kinds":["MISSING"],"row":{"departureDate":"2027-01-06","returnDate":"2027-01-09","outboundCode":"9G2501","returnCode":"9G2500"}},
    {"key":"bad","kinds":["PRICE"],"row":{"departureDate":"2027-01-05","returnDate":"2027-01-08","outboundCode":"9G2501","returnCode":"9G2500","prices":{"h3":{"adult":5}}}}]');
select from pg_temp.t('older upload refused after a newer approval', 'authenticated', 'product', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e2', '{}')$q$, false);
select from pg_temp.t('one bad row stops the whole approval', 'authenticated', 'product', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e3', '{gone,bad}')$q$, false, true);
select from pg_temp.eq('…and nothing was applied', (select is_open::text from combo_departures where departure_date = '2027-01-06' and combo_id = :live), 'true');
select from pg_temp.t('product takes a missing date off the site', 'authenticated', 'product', $q$select apply_combo_import('57000000-0000-4000-8000-0000000000e3', '{gone}')$q$, true, true);
select from pg_temp.t('anon no longer sees it', 'anon', null, $q$select 1 from combo_departures where departure_date = '2027-01-06' and combo_id = 'c5700000-0000-4000-8000-000000000001'$q$, false);

select case when ok then 'PASS' else 'FAIL' end as r, label, detail from results order by ok, label;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'scheduled_combos: % FAIL', (select count(*) from results where not ok); end if; end $$;
