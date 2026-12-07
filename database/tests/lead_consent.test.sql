-- lead_consent.test.sql
-- migrations/0038: consent proof columns, the PUBLIC consent sentence is
-- readable by anon (public site) but not writable, length limits hold.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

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

select from pg_temp.check_sql('anon reads the consent sentence', 'anon', null,
  $q$select default_value from setting_definitions where key = 'leads.consent_marketing_text'$q$, true);
select from pg_temp.check_sql('anon cannot change the consent sentence', 'anon', null,
  $q$update setting_definitions set default_value = '"x"' where key = 'leads.consent_marketing_text'$q$, false);
select from pg_temp.check_sql('service role saves a consenting lead', 'service_role', null,
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, consent_marketing, consent_marketing_at, consent_source, consent_text)
     values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Đồng Ý', '0900000401', true, now(), 'mice-form · https://example.test/mice', 'Tôi đồng ý nhận tin')$q$, true);
select from pg_temp.check_sql('consent text over 500 chars refused', 'service_role', null,
  $q$insert into form_submissions (organization_id, website_id, form_id, submission_type, full_name, phone, consent_marketing, consent_text)
     values ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'X', '0900000402', true, repeat('a', 501))$q$, false);
select from pg_temp.check_sql('anon cannot read consent columns', 'anon', null,
  'select consent_text from form_submissions', false);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'lead_consent: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'lead_consent: OK'
