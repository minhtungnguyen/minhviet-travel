-- crm_customers.test.sql
-- RLS tests for migrations/0042_crm_accounts_contacts.sql + policies/0027:
-- returning customers auto-link by phone/email, who sees which person /
-- company, MST rules, and that nobody can link to records they cannot see.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('66666666-6666-4666-8666-000000000001', 'admin-c@test.local'),
  ('66666666-6666-4666-8666-000000000002', 'sale1-c@test.local'),
  ('66666666-6666-4666-8666-000000000003', 'sale2-c@test.local'),
  ('66666666-6666-4666-8666-000000000004', 'ceo-c@test.local'),
  ('66666666-6666-4666-8666-000000000005', 'viewer-c@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('66666666-6666-4666-8666-000000000001', 'Quản trị C', 'ACTIVE'),
  ('66666666-6666-4666-8666-000000000002', 'Sale C1', 'ACTIVE'),
  ('66666666-6666-4666-8666-000000000003', 'Sale C2', 'ACTIVE'),
  ('66666666-6666-4666-8666-000000000004', 'Giám đốc C', 'ACTIVE'),
  ('66666666-6666-4666-8666-000000000005', 'Xem C', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '66666666-6666-4666-8666-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '66666666-6666-4666-8666-000000000002'::uuid, id from roles where key = 'SALES' union all
select '66666666-6666-4666-8666-000000000003'::uuid, id from roles where key = 'SALES' union all
select '66666666-6666-4666-8666-000000000004'::uuid, id from roles where key = 'CEO' union all
select '66666666-6666-4666-8666-000000000005'::uuid, id from roles where key = 'VIEWER';

-- Requests (inserted as the service would: the trigger links them).
insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, email, assigned_to, status) values
  ('e2000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Quay Lại', '0900 000 301', null, '66666666-6666-4666-8666-000000000002', 'NEW'),
  ('e2000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Quay Lại (lần 2)', '+84 900 000 301', null, '66666666-6666-4666-8666-000000000003', 'NEW'),
  ('e2000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'corporate', 'Chị Thử Email', '', 'Thu.Email@Example.test', '66666666-6666-4666-8666-000000000003', 'NEW'),
  ('e2000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'corporate', 'Anh Thử Email', '0900000399', 'thu.email@example.test', '66666666-6666-4666-8666-000000000003', 'NEW'),
  ('e2000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Rác', '0900000398', null, null, 'SPAM'),
  ('e2000000-0000-4000-8000-000000000006', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Không SĐT', '123', null, null, 'NEW');

-- A company (made by the admin) with the email contact under it.
insert into crm_accounts (id, organization_id, website_id, name, tax_code, created_by) values
  ('a2000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Công ty Mẫu ABC', '0101234567', '66666666-6666-4666-8666-000000000001');
update crm_contacts set account_id = 'a2000000-0000-4000-8000-000000000001', job_title = 'Trưởng phòng hành chính', is_primary = true
where email_normalized = 'thu.email@example.test';

select set_config('test.c3', (select contact_id::text from form_submissions where id = 'e2000000-0000-4000-8000-000000000003'), false);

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

create or replace function pg_temp.check_true(label text, probe text)
returns void language plpgsql as $$
declare ok boolean;
begin
  execute probe into ok;
  insert into results values (label, coalesce(ok, false), 'probe=' || coalesce(ok::text, 'null'));
end $$;

-- Auto-link
select pg_temp.check_true('returning customer (same phone, other format) links to one contact',
  $q$select count(distinct contact_id) = 1 and bool_and(contact_id is not null) from form_submissions where id in ('e2000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000002')$q$);
select pg_temp.check_true('same email (any case) links even with a new phone',
  $q$select count(distinct contact_id) = 1 from form_submissions where id in ('e2000000-0000-4000-8000-000000000003', 'e2000000-0000-4000-8000-000000000004')$q$);
select pg_temp.check_true('spam request creates no contact',
  $q$select contact_id is null from form_submissions where id = 'e2000000-0000-4000-8000-000000000005'$q$);
select pg_temp.check_true('request without usable phone/email creates no contact',
  $q$select contact_id is null from form_submissions where id = 'e2000000-0000-4000-8000-000000000006'$q$);
select pg_temp.check_true('new request of a company contact copies the company',
  $q$with ins as (
       insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone)
       values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'corporate', 'Anh Thử Email', '0900 000 399')
       returning account_id)
     select account_id = 'a2000000-0000-4000-8000-000000000001' from ins$q$);
select pg_temp.check_true('phone normaliser', $q$select normalize_vn_phone('+84 912-345-678') = '0912345678' and normalize_tax_code(' 0101 234 567-001 ') = '0101234567-001'$q$);

-- Who sees a person
select from pg_temp.check_sql('sale 1 sees the returning customer (own request)', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$select 1 from crm_contacts where phone_normalized = '0900000301'$q$, true);
select from pg_temp.check_sql('sale 1 does not see sale 2''s customer', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$select 1 from crm_contacts where email_normalized = 'thu.email@example.test'$q$, false);
select from pg_temp.check_sql('sale 2 sees own customer', 'authenticated', '66666666-6666-4666-8666-000000000003',
  $q$select 1 from crm_contacts where email_normalized = 'thu.email@example.test'$q$, true);
select from pg_temp.check_sql('CEO sees every contact', 'authenticated', '66666666-6666-4666-8666-000000000004',
  $q$select 1 from crm_contacts where email_normalized = 'thu.email@example.test'$q$, true);
select from pg_temp.check_sql('viewer (no lead permission) sees no contact', 'authenticated', '66666666-6666-4666-8666-000000000005',
  'select 1 from crm_contacts', false);
select from pg_temp.check_sql('anon sees no contact', 'anon', null, 'select 1 from crm_contacts', false);

-- Who sees a company
select from pg_temp.check_sql('sale 2 sees the company of their contact', 'authenticated', '66666666-6666-4666-8666-000000000003',
  $q$select 1 from crm_accounts where id = 'a2000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('sale 1 does not see that company', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$select 1 from crm_accounts where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('anon sees no company', 'anon', null, 'select 1 from crm_accounts', false);

-- Linking
select from pg_temp.check_sql('sale 1 cannot link own request to an unseen company', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$update form_submissions set account_id = 'a2000000-0000-4000-8000-000000000001' where id = 'e2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('sale 2 links own request to a visible company', 'authenticated', '66666666-6666-4666-8666-000000000003',
  $q$update form_submissions set account_id = 'a2000000-0000-4000-8000-000000000001' where id = 'e2000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('sale 1 cannot link own request to an unseen contact', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$update form_submissions set contact_id = current_setting('test.c3')::uuid where id = 'e2000000-0000-4000-8000-000000000001'$q$, false);

-- Creating
select from pg_temp.check_sql('sale creates a company and gets it back', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$insert into crm_accounts (organization_id, website_id, name, tax_code) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Công ty Sale Một', '0309999999') returning id$q$, true);
select from pg_temp.check_sql('sale adds a contact under own new company', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$with a as (insert into crm_accounts (organization_id, website_id, name) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Công ty Sale Một B') returning id)
     insert into crm_contacts (organization_id, website_id, account_id, full_name, phone) select '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', id, 'Kế toán Thử', '0900000377' from a returning id$q$, true);
select from pg_temp.check_sql('sale cannot add a contact under an unseen company', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$insert into crm_contacts (organization_id, website_id, account_id, full_name) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'a2000000-0000-4000-8000-000000000001', 'Kẻ lạ') returning id$q$, false);
select from pg_temp.check_sql('cannot create a record in someone else''s name', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$insert into crm_accounts (organization_id, website_id, name, created_by) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Giả danh', '66666666-6666-4666-8666-000000000003')$q$, false);
select from pg_temp.check_sql('MST must be 10 digits (or 10-3)', 'authenticated', '66666666-6666-4666-8666-000000000004',
  $q$insert into crm_accounts (organization_id, website_id, name, tax_code) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Sai MST', '12345')$q$, false);
select from pg_temp.check_sql('branch MST accepted', 'authenticated', '66666666-6666-4666-8666-000000000004',
  $q$insert into crm_accounts (organization_id, website_id, name, tax_code) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Chi nhánh', '0101234567-001')$q$, true);
select from pg_temp.check_sql('duplicate MST refused', 'authenticated', '66666666-6666-4666-8666-000000000004',
  $q$insert into crm_accounts (organization_id, website_id, name, tax_code) values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'Trùng', '0101234567')$q$, false);
select from pg_temp.check_sql('MST lookup tells sale 1 it exists but hides the id', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$select 1 from find_account_by_tax_code('0101 234 567') where account_id is null and not can_open$q$, true);
select from pg_temp.check_sql('MST lookup gives sale 2 the id', 'authenticated', '66666666-6666-4666-8666-000000000003',
  $q$select 1 from find_account_by_tax_code('0101234567') where account_id is not null and can_open$q$, true);
select from pg_temp.check_sql('anon cannot look up MST', 'anon', null,
  $q$select 1 from find_account_by_tax_code('0101234567')$q$, false);

-- Editing / deleting
select from pg_temp.check_sql('sale 2 edits a visible company', 'authenticated', '66666666-6666-4666-8666-000000000003',
  $q$update crm_accounts set address = 'Hải Phòng' where id = 'a2000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('sale 1 cannot edit an unseen company', 'authenticated', '66666666-6666-4666-8666-000000000002',
  $q$update crm_accounts set address = 'X' where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('created_by cannot be changed', 'authenticated', '66666666-6666-4666-8666-000000000004',
  $q$update crm_accounts set created_by = '66666666-6666-4666-8666-000000000002' where id = 'a2000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('no hard delete, even for CEO', 'authenticated', '66666666-6666-4666-8666-000000000004',
  $q$delete from crm_contacts where email_normalized = 'thu.email@example.test'$q$, false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'crm_customers: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'crm_customers: OK'
