-- page_comments.test.sql
-- RLS tests for migrations/0032_page_comments.sql, policies/0018 and
-- seeds/0029_page_comments.sql. Run with database/tests/run.sh only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('22222222-2222-4222-8222-000000000001', 'mkt-c@test.local'),
  ('22222222-2222-4222-8222-000000000002', 'viewer-c@test.local'),
  ('22222222-2222-4222-8222-000000000003', 'norole-c@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('22222222-2222-4222-8222-000000000001', 'MKT', 'ACTIVE'),
  ('22222222-2222-4222-8222-000000000002', 'VIEW', 'ACTIVE'),
  ('22222222-2222-4222-8222-000000000003', 'NONE', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '22222222-2222-4222-8222-000000000001'::uuid, id from roles where key = 'MARKETING' union all
select '22222222-2222-4222-8222-000000000002'::uuid, id from roles where key = 'VIEWER';

insert into page_comments (id, website_id, page_path, kind, author_name, author_email, body, status) values
  ('c0000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'COMMENT', 'An', 'an@example.com', 'Đã duyệt', 'APPROVED'),
  ('c0000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'QUESTION', 'Bình', null, 'Chờ duyệt', 'PENDING'),
  ('c0000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'COMMENT', 'Spam', null, 'buy now', 'SPAM');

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

-- Visitor
select from pg_temp.check_sql('anon reads approved posts (public columns)', 'anon', null,
  'select id, website_id, page_path, kind, parent_id, author_name, body, status, is_staff_reply, verified_booking, created_at from page_comments', true);
select from pg_temp.check_sql('anon never sees pending posts', 'anon', null, $q$select id from page_comments where status = 'PENDING'$q$, false);
select from pg_temp.check_sql('anon never sees spam', 'anon', null, $q$select id from page_comments where status = 'SPAM'$q$, false);
select from pg_temp.check_sql('anon cannot read email', 'anon', null, 'select author_email from page_comments', false);
select from pg_temp.check_sql('anon cannot read phone (0033)', 'anon', null, 'select author_phone from page_comments', false);
select from pg_temp.check_sql('anon cannot read ip hash', 'anon', null, 'select ip_hash from page_comments', false);
select from pg_temp.check_sql('anon cannot read booking note', 'anon', null, 'select verified_note from page_comments', false);
select from pg_temp.check_sql('anon cannot insert', 'anon', null,
  $q$insert into page_comments (website_id, page_path, author_name, body) values ('00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'x', 'y')$q$, false);
select from pg_temp.check_sql('anon cannot approve', 'anon', null,
  $q$update page_comments set status = 'APPROVED' where id = 'c0000000-0000-4000-8000-000000000002'$q$, false);

-- 0033: phone format (the site normalises to 0xxxxxxxxx before insert)
select from pg_temp.check_sql('service insert with valid phone', 'postgres', null,
  $q$insert into page_comments (website_id, page_path, author_name, author_email, author_phone, body) values ('00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'Lan', 'lan@example.com', '0912345678', 'Câu hỏi')$q$, true);
select from pg_temp.check_sql('phone with bad format is refused', 'postgres', null,
  $q$insert into page_comments (website_id, page_path, author_name, author_email, author_phone, body) values ('00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'Lan', 'lan@example.com', '+84 912', 'Câu hỏi')$q$, false);

-- Signed in without permission
select from pg_temp.check_sql('no-role account sees nothing (no email leak)', 'authenticated', '22222222-2222-4222-8222-000000000003',
  'select author_email from page_comments', false);
select from pg_temp.check_sql('no-role account cannot read phone', 'authenticated', '22222222-2222-4222-8222-000000000003',
  'select author_phone from page_comments', false);
select from pg_temp.check_sql('no-role account cannot approve', 'authenticated', '22222222-2222-4222-8222-000000000003',
  $q$update page_comments set status = 'APPROVED' where id = 'c0000000-0000-4000-8000-000000000002'$q$, false);

-- Viewer: read only
select from pg_temp.check_sql('viewer reads the queue incl. pending', 'authenticated', '22222222-2222-4222-8222-000000000002',
  $q$select author_email, author_phone from page_comments where status = 'PENDING'$q$, true);
select from pg_temp.check_sql('viewer cannot approve', 'authenticated', '22222222-2222-4222-8222-000000000002',
  $q$update page_comments set status = 'APPROVED' where id = 'c0000000-0000-4000-8000-000000000002'$q$, false);

-- Marketing: moderates
select from pg_temp.check_sql('marketing approves', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$update page_comments set status = 'APPROVED' where id = 'c0000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('marketing posts a staff reply', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$insert into page_comments (website_id, page_path, kind, parent_id, author_name, body, status, is_staff_reply) values ('00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'COMMENT', 'c0000000-0000-4000-8000-000000000001', 'Minh Việt Travel', 'Cảm ơn', 'APPROVED', true)$q$, true);
select from pg_temp.check_sql('marketing cannot insert a fake visitor post', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$insert into page_comments (website_id, page_path, author_name, body, status) values ('00000000-0000-4000-8000-000000000003', '/tin-tuc/bai-a', 'Khách giả', 'Tour rất tốt', 'APPROVED')$q$, false);

select from pg_temp.check_sql('marketing cannot rewrite a visitor post', 'authenticated', '22222222-2222-4222-8222-000000000001',
  $q$update page_comments set body = 'Tour tuyệt vời' where id = 'c0000000-0000-4000-8000-000000000001'$q$, false);

-- Schema rules
do $$ begin
  begin
    insert into page_comments (website_id, page_path, kind, author_name, body, verified_booking) values ('00000000-0000-4000-8000-000000000003', '/tour/x', 'EXPERIENCE', 'A', 'B', true);
    insert into results values ('verified badge needs a booking note', false, 'insert accepted');
  exception when check_violation then insert into results values ('verified badge needs a booking note', true, 'rejected');
  end;
  begin
    insert into page_comments (website_id, page_path, kind, author_name, body, verified_booking, verified_note) values ('00000000-0000-4000-8000-000000000003', '/tin-tuc/x', 'COMMENT', 'A', 'B', true, 'MV123');
    insert into results values ('verified badge only on experiences', false, 'insert accepted');
  exception when check_violation then insert into results values ('verified badge only on experiences', true, 'rejected');
  end;
  begin
    insert into page_comments (website_id, page_path, author_name, body) values ('00000000-0000-4000-8000-000000000003', 'https://evil.example', 'A', 'B');
    insert into results values ('page_path must be a site path', false, 'insert accepted');
  exception when check_violation then insert into results values ('page_path must be a site path', true, 'rejected');
  end;
end $$;

insert into results select 'seed: permissions present', count(*) = 2, count(*)::text from permissions where key in ('comment.read', 'comment.moderate');

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by ok, label;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'page_comments tests failed'; end if; end $$;
