-- lead_manual_dedup.test.sql
-- RLS tests for migrations/0037 + policies/0024: manual lead entry from a
-- personal chat, duplicate lookup without leaking data, merge stamping.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('55555555-5555-4555-8555-000000000001', 'admin-m@test.local'),
  ('55555555-5555-4555-8555-000000000002', 'sale1-m@test.local'),
  ('55555555-5555-4555-8555-000000000003', 'sale2-m@test.local'),
  ('55555555-5555-4555-8555-000000000004', 'mkt-m@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('55555555-5555-4555-8555-000000000001', 'Quản trị', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000002', 'Sale Một', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000003', 'Sale Hai', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000004', 'Marketing', 'ACTIVE');
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '55555555-%';
insert into user_roles (user_profile_id, role_id)
select '55555555-5555-4555-8555-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '55555555-5555-4555-8555-000000000002'::uuid, id from roles where key = 'SALES' union all
select '55555555-5555-4555-8555-000000000003'::uuid, id from roles where key = 'SALES' union all
select '55555555-5555-4555-8555-000000000004'::uuid, id from roles where key = 'MARKETING';

-- Existing lead of sale 2, phone written with +84 and spaces.
insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, email, assigned_to) values
  ('a5000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Cũ', '+84 900 000 201', 'Cu@Example.test', '55555555-5555-4555-8555-000000000003'),
  ('a5000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Mới Trùng', '0900000201', null, '55555555-5555-4555-8555-000000000001');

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

create or replace function pg_temp.check_after(label text, uid text, upd text, probe text)
returns void language plpgsql as $$
declare ok boolean; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', uid, true);
    set local role authenticated;
    execute upd;
    reset role;
    execute probe into ok;
    raise exception 'rollback-ok';
  exception when others then
    reset role;
    if sqlerrm <> 'rollback-ok' then err := sqlerrm; end if;
  end;
  insert into results values (label, err is null and coalesce(ok, false), coalesce(err, 'probe=' || coalesce(ok::text, 'null')));
end $$;

insert into results select 'phone normalized (+84 -> 0)', phone_normalized = '0900000201', phone_normalized from form_submissions where id = 'a5000000-0000-4000-8000-000000000001';
insert into results select 'email normalized lower', email_normalized = 'cu@example.test', email_normalized from form_submissions where id = 'a5000000-0000-4000-8000-000000000001';
insert into results select 'manual-entry form seeded', count(*) >= 1, count(*)::text from forms where key = 'manual-entry';

-- Manual entry
select from pg_temp.check_sql('sale 1 creates own manual lead', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, created_by, source_label)
     select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', f.id, 'individual', 'Khách Zalo', '0900000301', '55555555-5555-4555-8555-000000000002', '55555555-5555-4555-8555-000000000002', 'Zalo cá nhân - Sale Một'
     from forms f where f.key = 'manual-entry' and f.website_id = '00000000-0000-4000-8000-000000000003'$q$, true);
select from pg_temp.check_sql('sale 1 cannot create lead for sale 2', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, created_by)
     select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', f.id, 'individual', 'X', '0900000302', '55555555-5555-4555-8555-000000000003', '55555555-5555-4555-8555-000000000002'
     from forms f where f.key = 'manual-entry' and f.website_id = '00000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('sale 1 cannot forge created_by', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, created_by)
     select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', f.id, 'individual', 'X', '0900000303', '55555555-5555-4555-8555-000000000002', '55555555-5555-4555-8555-000000000001'
     from forms f where f.key = 'manual-entry' and f.website_id = '00000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('staff cannot insert as a web form', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, created_by)
     values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'X', '0900000304', '55555555-5555-4555-8555-000000000002', '55555555-5555-4555-8555-000000000002')$q$, false);
select from pg_temp.check_sql('marketing cannot create leads', 'authenticated', '55555555-5555-4555-8555-000000000004',
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, created_by)
     select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', f.id, 'individual', 'X', '0900000305', '55555555-5555-4555-8555-000000000004', '55555555-5555-4555-8555-000000000004'
     from forms f where f.key = 'manual-entry' and f.website_id = '00000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('anon cannot create leads', 'anon', null,
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone)
     select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', f.id, 'individual', 'X', '0900000306'
     from forms f where f.key = 'manual-entry' and f.website_id = '00000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('admin creates manual lead for sale 2', 'authenticated', '55555555-5555-4555-8555-000000000001',
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to, created_by)
     select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', f.id, 'corporate', 'Công ty Giả', '0900000307', '55555555-5555-4555-8555-000000000003', '55555555-5555-4555-8555-000000000001'
     from forms f where f.key = 'manual-entry' and f.website_id = '00000000-0000-4000-8000-000000000003'$q$, true);

-- Duplicate lookup
begin;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-000000000002', true);
set local role authenticated;
insert into results select 'sale 1 finds dup by phone (other format)', count(*) = 2, count(*)::text from find_lead_duplicates('84900000201', null, null);
insert into results select 'sale 1 sees dup owner name, cannot open it', bool_and(not can_open) and bool_or(assignee_name = 'Sale Hai'), string_agg(assignee_name || ':' || can_open, ',') from find_lead_duplicates('0900 000 201', null, null);
insert into results select 'dup by email ignores case/space', count(*) = 1, count(*)::text from find_lead_duplicates(null, '  CU@example.TEST ', null);
insert into results select 'short phone never matches', count(*) = 0, count(*)::text from find_lead_duplicates('0201', null, null);
insert into results select 'exclude works', count(*) = 1, count(*)::text from find_lead_duplicates('0900000201', null, 'a5000000-0000-4000-8000-000000000002');
reset role;
select set_config('request.jwt.claim.sub', '55555555-5555-4555-8555-000000000004', true);
set local role authenticated;
insert into results select 'marketing gets no duplicates', count(*) = 0, count(*)::text from find_lead_duplicates('0900000201', null, null);
reset role;
commit;
select from pg_temp.check_sql('anon cannot call find_lead_duplicates', 'anon', null, $q$select * from find_lead_duplicates('0900000201', null, null)$q$, false);

-- Merge
select pg_temp.check_after('admin merges new lead into old, stamped', '55555555-5555-4555-8555-000000000001',
  $q$update form_submissions set duplicate_of = 'a5000000-0000-4000-8000-000000000001' where id = 'a5000000-0000-4000-8000-000000000002'$q$,
  $q$select merged_by = '55555555-5555-4555-8555-000000000001' and merged_at is not null from form_submissions where id = 'a5000000-0000-4000-8000-000000000002'$q$);
select from pg_temp.check_sql('cannot merge a lead into itself', 'authenticated', '55555555-5555-4555-8555-000000000001',
  $q$update form_submissions set duplicate_of = id where id = 'a5000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('sale 1 cannot merge a lead they cannot see', 'authenticated', '55555555-5555-4555-8555-000000000002',
  $q$update form_submissions set duplicate_of = 'a5000000-0000-4000-8000-000000000002' where id = 'a5000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('staff cannot rewrite source_label', '55555555-5555-4555-8555-000000000001',
  $q$update form_submissions set source_label = 'giả mạo' where id = 'a5000000-0000-4000-8000-000000000001'$q$,
  $q$select source_label is null from form_submissions where id = 'a5000000-0000-4000-8000-000000000001'$q$);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'lead_manual_dedup: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'lead_manual_dedup: OK'
