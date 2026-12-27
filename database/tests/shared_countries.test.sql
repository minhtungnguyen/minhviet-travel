-- shared_countries.test.sql
-- Tests for migrations/0067_shared_countries.sql and seeds/0073.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('67676767-0000-4000-8000-000000000001', 'sanpham@test.local'),
  ('67676767-0000-4000-8000-000000000002', 'khongquyen@test.local');
insert into user_profiles (id, display_name, account_status)
select id, email, 'ACTIVE' from auth.users where id::text like '67676767-%';
insert into user_roles (user_profile_id, role_id)
select '67676767-0000-4000-8000-000000000001'::uuid, id from roles where key = 'PRODUCT';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '67676767-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to anon, authenticated;

insert into results select 'seed: 198 countries, all with name, region and code',
  count(*) = 198 and bool_and(name_vi is not null and region is not null and tour_code is not null), count(*)::text from countries;
insert into results select 'seed: Sri Lanka is SRL', tour_code = 'SRL', tour_code from countries where code = 'LK';
insert into results select 'seed: every name and other name leads back to one country',
  count(*) = 0, string_agg(n, ', ')
from (select c.name_vi, x as n from countries c, unnest(c.aliases || c.name || c.name_vi) x) t
where shared_country_names(array[n]) <> array[name_vi];
insert into results select 'seed: no international tour keeps an unshared name',
  count(*) = 0, string_agg(distinct array_to_string(countries, ','), ' | ')
from group_tours where market = 'INTERNATIONAL' and exists (select 1 from unnest(countries) x where not exists (select 1 from countries c where c.name_vi = x));

insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status, countries) values
  ('67000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'nuoc-1', 'A', 'T', 2, 1, 'X', 'PUBLISHED', '{" hong  KONG ",Trung Quốc,Hồng Kông}'),
  ('67000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'nuoc-2', 'B', 'T', 2, 1, 'X', 'DRAFT', '{Atlantis,Srilanka}'),
  ('67000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'DOMESTIC', 'nuoc-3', 'C', 'T', 2, 1, 'X', 'DRAFT', '{Hong Kong,Lào Cai}');
create or replace function pg_temp.names(n int) returns text language sql as $$
  select array_to_string(countries, '|') from public.group_tours where id = ('67000000-0000-4000-8000-00000000000' || n)::uuid $$;

insert into results values
  ('other name is stored as the shared name, once, in order', pg_temp.names(1) = 'Hồng Kông|Trung Quốc', pg_temp.names(1)),
  ('unknown name is kept', pg_temp.names(2) = 'Atlantis|Sri Lanka', pg_temp.names(2)),
  ('domestic tour is left alone', pg_temp.names(3) = 'Hong Kong|Lào Cai', pg_temp.names(3));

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

select from pg_temp.check_sql('guest reads the list', 'anon', null, 'select * from countries', true);
select from pg_temp.check_sql('guest cannot edit', 'anon', null, $q$update countries set region = 'X' where code = 'JP'$q$, false);
select from pg_temp.check_sql('staff without the right cannot edit', 'authenticated', '67676767-0000-4000-8000-000000000002', $q$update countries set region = 'X' where code = 'JP'$q$, false);
select from pg_temp.check_sql('product staff edits', 'authenticated', '67676767-0000-4000-8000-000000000001', $q$update countries set region = 'X' where code = 'JP'$q$, true);
select from pg_temp.check_sql('same name twice refused', 'authenticated', '67676767-0000-4000-8000-000000000001', $q$insert into countries (code, name, name_vi) values ('XK', 'Kosovo', 'nhật bản')$q$, false);
select from pg_temp.check_sql('other name of another country refused', 'authenticated', '67676767-0000-4000-8000-000000000001', $q$update countries set aliases = array['Hoa Kỳ'] where code = 'JP'$q$, false);
select from pg_temp.check_sql('tour code MV refused', 'authenticated', '67676767-0000-4000-8000-000000000001', $q$update countries set tour_code = 'MV' where code = 'JP'$q$, false);
select from pg_temp.check_sql('tour code of 4 letters refused', 'authenticated', '67676767-0000-4000-8000-000000000001', $q$update countries set tour_code = 'JAPA' where code = 'JP'$q$, false);
select from pg_temp.check_sql('sync function not callable', 'authenticated', '67676767-0000-4000-8000-000000000001', 'select countries_sync_tours()', false);

-- A rename by product staff (no right to publish) reaches the published tour.
select set_config('request.jwt.claim.sub', '67676767-0000-4000-8000-000000000001', false);
set role authenticated;
update countries set name_vi = 'Hương Cảng' where code = 'HK';
update countries set aliases = aliases || 'Atlantis'::text where code = 'GR';
reset role;
insert into results values
  ('rename reaches published tours', pg_temp.names(1) = 'Hương Cảng|Trung Quốc', pg_temp.names(1)),
  ('new other name fixes old tours', pg_temp.names(2) = 'Hy Lạp|Sri Lanka', pg_temp.names(2));
insert into results select 'old name becomes an other name, the new one leaves the list',
  'Hồng Kông' = any(aliases) and not 'Hương Cảng' = any(aliases), array_to_string(aliases, '|') from countries where code = 'HK';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'shared countries tests failed'; end if;
end $$;
