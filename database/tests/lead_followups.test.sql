-- lead_followups.test.sql
-- RLS tests for migrations/0036_lead_followups.sql + policies/0023: the
-- timeline follows lead visibility, is append-only, and logging a call
-- stamps last_contacted_at. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('44444444-4444-4444-8444-000000000001', 'admin-f@test.local'),
  ('44444444-4444-4444-8444-000000000002', 'sale1-f@test.local'),
  ('44444444-4444-4444-8444-000000000003', 'sale2-f@test.local'),
  ('44444444-4444-4444-8444-000000000004', 'mkt-f@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('44444444-4444-4444-8444-000000000001', 'Quản trị', 'ACTIVE'),
  ('44444444-4444-4444-8444-000000000002', 'Sale Một', 'ACTIVE'),
  ('44444444-4444-4444-8444-000000000003', 'Sale Hai', 'ACTIVE'),
  ('44444444-4444-4444-8444-000000000004', 'Marketing', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '44444444-4444-4444-8444-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '44444444-4444-4444-8444-000000000002'::uuid, id from roles where key = 'SALES' union all
select '44444444-4444-4444-8444-000000000003'::uuid, id from roles where key = 'SALES' union all
select '44444444-4444-4444-8444-000000000004'::uuid, id from roles where key = 'MARKETING';

insert into form_submissions (id, organization_id, website_id, form_id, submission_type, full_name, phone, assigned_to) values
  ('e0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả A', '0900000101', '44444444-4444-4444-8444-000000000002'),
  ('e0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000120', 'individual', 'Khách Giả B', '0900000102', '44444444-4444-4444-8444-000000000003');
insert into lead_interactions (id, submission_id, kind, body, created_by) values
  ('f0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'note', 'Ghi chú A', '44444444-4444-4444-8444-000000000002'),
  ('f0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000002', 'note', 'Ghi chú B', '44444444-4444-4444-8444-000000000003');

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

-- Read
select from pg_temp.check_sql('sale 1 reads own lead timeline', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$select id from lead_interactions where submission_id = 'e0000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('sale 1 cannot read sale 2 timeline', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$select id from lead_interactions where submission_id = 'e0000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('admin reads every timeline', 'authenticated', '44444444-4444-4444-8444-000000000001',
  $q$select id from lead_interactions where submission_id = 'e0000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('marketing reads nothing', 'authenticated', '44444444-4444-4444-8444-000000000004',
  'select id from lead_interactions', false);
select from pg_temp.check_sql('anon reads nothing', 'anon', null, 'select id from lead_interactions', false);

-- Write
select from pg_temp.check_sql('sale 1 logs a call on own lead', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000001', 'call', 'Đã gọi, hẹn gửi báo giá')$q$, true);
select from pg_temp.check_sql('sale 1 cannot log on sale 2 lead', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000002', 'call', 'x')$q$, false);
select from pg_temp.check_sql('sale 1 cannot write as someone else', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body, created_by) values ('e0000000-0000-4000-8000-000000000001', 'note', 'x', '44444444-4444-4444-8444-000000000001')$q$, false);
select from pg_temp.check_sql('sale 1 cannot edit a timeline entry', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$update lead_interactions set body = 'sửa' where id = 'f0000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('sale 1 cannot delete a timeline entry', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$delete from lead_interactions where id = 'f0000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('marketing cannot log', 'authenticated', '44444444-4444-4444-8444-000000000004',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000001', 'note', 'x')$q$, false);
select from pg_temp.check_sql('unknown kind refused', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000001', 'sms', 'x')$q$, false);
select from pg_temp.check_sql('empty body refused', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000001', 'note', '')$q$, false);

-- Next step + trigger
select from pg_temp.check_sql('sale 1 sets next step on own lead', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$update form_submissions set next_action = 'Gửi báo giá', next_action_due_at = now() + interval '1 day' where id = 'e0000000-0000-4000-8000-000000000001'$q$, true);
select from pg_temp.check_sql('next step over 300 chars refused', 'authenticated', '44444444-4444-4444-8444-000000000002',
  $q$update form_submissions set next_action = repeat('a', 301) where id = 'e0000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('logging a call stamps last_contacted_at', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000001', 'zalo', 'Nhắn Zalo')$q$,
  $q$select last_contacted_at is not null from form_submissions where id = 'e0000000-0000-4000-8000-000000000001'$q$);
select pg_temp.check_after('a plain note does not stamp last_contacted_at', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (submission_id, kind, body) values ('e0000000-0000-4000-8000-000000000001', 'note', 'Ghi chú')$q$,
  $q$select last_contacted_at is null from form_submissions where id = 'e0000000-0000-4000-8000-000000000001'$q$);
select pg_temp.check_after('created_by defaults to the caller', '44444444-4444-4444-8444-000000000002',
  $q$insert into lead_interactions (id, submission_id, kind, body) values ('f0000000-0000-4000-8000-000000000009', 'e0000000-0000-4000-8000-000000000001', 'note', 'x')$q$,
  $q$select created_by = '44444444-4444-4444-8444-000000000002' from lead_interactions where id = 'f0000000-0000-4000-8000-000000000009'$q$);

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'lead_followups: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'lead_followups: OK'
