-- showroom.test.sql
-- RLS + publish-guard tests for migrations/0022_showroom.sql,
-- policies/0009_showroom_policies.sql and seeds/0014_showroom.sql.
-- Run on a throw-away local Postgres (database/tests/run.sh on the RBAC
-- branch, or scripts/db/test-showroom.sh). Never on a real database.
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
insert into results select 'seed: 13 cruises + 2 hotels published',
  count(*) = 15, count(*)::text from showroom_items where status = 'PUBLISHED';

-- Anonymous visitor
select from pg_temp.check_sql('anon reads published public columns', 'anon', null,
  'select id, name, gallery from showroom_items', true);
select from pg_temp.check_sql('anon cannot read verification_note', 'anon', null,
  'select verification_note from showroom_items', false);
select from pg_temp.check_sql('anon cannot insert', 'anon', null,
  $q$insert into showroom_items (website_id, kind, area_id, slug, name, summary)
     values ('00000000-0000-4000-8000-000000000003','CRUISE','7a1c0000-0000-4000-8000-000000000001','x-y','X','Y')$q$, false);

-- OPERATION: manage but not publish
select from pg_temp.check_sql('operation creates a draft', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$insert into showroom_items (website_id, kind, area_id, slug, name, summary)
     values ('00000000-0000-4000-8000-000000000003','CRUISE','7a1c0000-0000-4000-8000-000000000001','tau-moi','Tàu mới','Mô tả')$q$, true);
select from pg_temp.check_sql('operation cannot insert as PUBLISHED', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$insert into showroom_items (website_id, kind, area_id, slug, name, summary, status)
     values ('00000000-0000-4000-8000-000000000003','CRUISE','7a1c0000-0000-4000-8000-000000000001','tau-moi','Tàu mới','Mô tả','PUBLISHED')$q$, false);
select from pg_temp.check_sql('operation cannot edit a live item', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$update showroom_items set name = 'Hack' where slug = 'ambassador-cruise'$q$, false);
select from pg_temp.check_sql('operation cannot unpublish', 'authenticated', '11111111-1111-4111-8111-000000000002',
  $q$update showroom_items set status = 'ARCHIVED' where slug = 'ambassador-cruise'$q$, false);

-- MARKETING: full rights
select from pg_temp.check_sql('marketing edits a live item', 'authenticated', '11111111-1111-4111-8111-000000000001',
  $q$update showroom_items set tagline = 'Mới' where slug = 'ambassador-cruise'$q$, true);
select from pg_temp.check_sql('marketing adds an area', 'authenticated', '11111111-1111-4111-8111-000000000001',
  $q$insert into showroom_areas (website_id, kind, slug, name, region)
     values ('00000000-0000-4000-8000-000000000003','HOTEL','da-nang','Đà Nẵng','Miền Trung')$q$, true);

-- SALES: read only
select from pg_temp.check_sql('sales reads internal notes', 'authenticated', '11111111-1111-4111-8111-000000000003',
  'select verification_note from showroom_items', true);
select from pg_temp.check_sql('sales cannot edit', 'authenticated', '11111111-1111-4111-8111-000000000003',
  $q$update showroom_items set tagline = 'x' where slug = 'ambassador-cruise'$q$, false);

-- Guard is not callable as RPC
select from pg_temp.check_sql('guard function not executable by authenticated', 'authenticated', '11111111-1111-4111-8111-000000000001',
  'select showroom_items_guard_publish()', false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'showroom tests failed'; end if;
end $$;
