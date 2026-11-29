-- visa_catalog.test.sql
-- RLS tests for migrations/0025_visa_catalog.sql and
-- policies/0013_visa_catalog_policies.sql.
-- Run on a throw-away local Postgres with scripts/db/test-visa-catalog.sh.
-- Never on a real database.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('22222222-2222-4222-8222-000000000001', 'marketing@test.local'),
  ('22222222-2222-4222-8222-000000000002', 'sales@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('22222222-2222-4222-8222-000000000001', 'MKT', 'ACTIVE'),
  ('22222222-2222-4222-8222-000000000002', 'SALES', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '22222222-2222-4222-8222-000000000001'::uuid, id from roles where key = 'MARKETING' union all
select '22222222-2222-4222-8222-000000000002'::uuid, id from roles where key = 'SALES';

insert into visa_catalog_entries (website_id, kind, slug, name, region, services, status) values
  ('00000000-0000-4000-8000-000000000003', 'COUNTRY', 'nhat-ban', 'Nhật Bản', 'dong-a', '[{"name":"Visa du lịch"}]', 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000003', 'COUNTRY', 'an-di', 'Ẩn đi', 'chau-au', '[{"name":"Visa"}]', 'INACTIVE'),
  ('00000000-0000-4000-8000-000000000003', 'FOREIGNER_SERVICE', 'e-visa-viet-nam', 'E-visa Việt Nam', null, '[]', 'ACTIVE');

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
  insert into results values (label, (err is null and n > 0) = expect_ok, coalesce(err, 'ok rows=' || n));
end $$;

create or replace function pg_temp.count_as(role_name text, uid text, sql text)
returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  execute format('set local role %I', role_name);
  execute sql into n;
  reset role;
  return n;
end $$;

-- Anonymous visitor: only ACTIVE rows, no writes
insert into results select 'anon sees only the 2 active entries',
  pg_temp.count_as('anon', null, 'select count(*) from visa_catalog_entries') = 2, 'anon count';
select from pg_temp.check_sql('anon cannot insert', 'anon', null,
  $q$insert into visa_catalog_entries (website_id, kind, slug, name, region, services)
     values ('00000000-0000-4000-8000-000000000003','COUNTRY','x','X','dong-a','[{"name":"V"}]')$q$, false);
select from pg_temp.check_sql('anon cannot update', 'anon', null,
  $q$update visa_catalog_entries set name = 'Hacked'$q$, false);

-- SALES: cms.page.read only
insert into results select 'sales sees hidden entries too',
  pg_temp.count_as('authenticated', '22222222-2222-4222-8222-000000000002', 'select count(*) from visa_catalog_entries') = 3, 'sales count';
select from pg_temp.check_sql('sales cannot edit', 'authenticated', '22222222-2222-4222-8222-000000000002',
  $q$update visa_catalog_entries set name = 'Đổi tên' where slug = 'nhat-ban'$q$, false);

-- MARKETING: cms.page.update
select from pg_temp.check_sql('marketing adds a country', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$insert into visa_catalog_entries (website_id, kind, slug, name, region, services)
     values ('00000000-0000-4000-8000-000000000003','COUNTRY','uc','Úc','chau-dai-duong','[{"name":"Visa 600"}]')$q$, true);
select from pg_temp.check_sql('marketing edits and hides', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$update visa_catalog_entries set status = 'INACTIVE' where slug = 'nhat-ban'$q$, true);
select from pg_temp.check_sql('marketing cannot hard-delete', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$delete from visa_catalog_entries where slug = 'nhat-ban'$q$, false);

-- Constraints
select from pg_temp.check_sql('country needs a known region', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$insert into visa_catalog_entries (website_id, kind, slug, name, region, services)
     values ('00000000-0000-4000-8000-000000000003','COUNTRY','sai','Sai','mars','[]')$q$, false);
select from pg_temp.check_sql('services must be an array', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$insert into visa_catalog_entries (website_id, kind, slug, name, services)
     values ('00000000-0000-4000-8000-000000000003','FOREIGNER_SERVICE','sai2','Sai','{}')$q$, false);
select from pg_temp.check_sql('slug is unique per kind', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$insert into visa_catalog_entries (website_id, kind, slug, name, region, services)
     values ('00000000-0000-4000-8000-000000000003','COUNTRY','NHAT-BAN','Trùng','dong-a','[{"name":"V"}]')$q$, false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'visa catalogue RLS tests failed'; end if;
end $$;
