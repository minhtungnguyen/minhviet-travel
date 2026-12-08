-- share_kit.test.sql
-- RLS + status-trigger tests for migrations/0040_share_kit.sql,
-- policies/0025 and seeds/0040. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- 1 SUPER_ADMIN, 1 MARKETING (create + approve), 1 SALES (create only), 1 OPERATION (nothing)
insert into auth.users (id, email) values
  ('55555555-5555-4555-8555-000000000001', 'admin-s@test.local'),
  ('55555555-5555-4555-8555-000000000002', 'mkt-s@test.local'),
  ('55555555-5555-4555-8555-000000000003', 'sale-s@test.local'),
  ('55555555-5555-4555-8555-000000000004', 'ops-s@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('55555555-5555-4555-8555-000000000001', 'Quản trị', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000002', 'Marketing', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000003', 'Sale', 'ACTIVE'),
  ('55555555-5555-4555-8555-000000000004', 'Điều hành', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '55555555-5555-4555-8555-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '55555555-5555-4555-8555-000000000002'::uuid, id from roles where key = 'MARKETING' union all
select '55555555-5555-4555-8555-000000000003'::uuid, id from roles where key = 'SALES' union all
select '55555555-5555-4555-8555-000000000004'::uuid, id from roles where key = 'OPERATION';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '55555555-%';

-- p1 draft by sale, p2 pending by sale, p3 pending by marketing, p4 approved by sale (approved by marketing), p5 pending by admin
insert into share_kit_posts (id, website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, status, created_by) values
  ('a5000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'group_tour', 'nhat-ban', 'Nhật Bản', '/tour-ghep-quoc-te/nhat-ban', 'facebook', 'Bài thử 1', 'tour-ghep-nhat-ban', 'https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban?utm_source=facebook', 'draft', '55555555-5555-4555-8555-000000000003'),
  ('a5000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'group_tour', 'nhat-ban', 'Nhật Bản', '/tour-ghep-quoc-te/nhat-ban', 'zalo', 'Bài thử 2', 'tour-ghep-nhat-ban', 'https://www.minhviettravel.com/tour-ghep-quoc-te/nhat-ban?utm_source=zalo', 'pending', '55555555-5555-4555-8555-000000000003'),
  ('a5000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'deal', 'uu-dai-a', 'Ưu đãi A', '/uu-dai/uu-dai-a', 'tiktok', 'Bài thử 3', 'uu-dai-a', 'https://www.minhviettravel.com/uu-dai/uu-dai-a?utm_source=tiktok', 'pending', '55555555-5555-4555-8555-000000000002'),
  ('a5000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-000000000003', 'article', 'bai-a', 'Bài A', '/tin-tuc/bai-a', 'facebook', 'Bài thử 4', 'tin-bai-a', 'https://www.minhviettravel.com/tin-tuc/bai-a?utm_source=facebook', 'pending', '55555555-5555-4555-8555-000000000003'),
  ('a5000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000003', 'article', 'bai-b', 'Bài B', '/tin-tuc/bai-b', 'zalo', 'Bài thử 5', 'tin-bai-b', 'https://www.minhviettravel.com/tin-tuc/bai-b?utm_source=zalo', 'pending', '55555555-5555-4555-8555-000000000001');
-- The insert above ran as postgres (auth.uid() null): restore authors, then approve p4 as marketing.
alter table share_kit_posts disable trigger share_kit_posts_guard;
update share_kit_posts set created_by = case id
  when 'a5000000-0000-4000-8000-000000000003' then '55555555-5555-4555-8555-000000000002'::uuid
  when 'a5000000-0000-4000-8000-000000000005' then '55555555-5555-4555-8555-000000000001'::uuid
  else '55555555-5555-4555-8555-000000000003'::uuid end;
update share_kit_posts set status = 'approved', reviewed_by = '55555555-5555-4555-8555-000000000002', reviewed_at = now() where id = 'a5000000-0000-4000-8000-000000000004';
alter table share_kit_posts enable trigger share_kit_posts_guard;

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

\set admin '''55555555-5555-4555-8555-000000000001'''
\set mkt '''55555555-5555-4555-8555-000000000002'''
\set sale '''55555555-5555-4555-8555-000000000003'''
\set ops '''55555555-5555-4555-8555-000000000004'''

-- Read
select from pg_temp.check_sql('1.1 sale reads the history', 'authenticated', :sale, 'select id from share_kit_posts', true);
select from pg_temp.check_sql('1.2 operation reads nothing', 'authenticated', :ops, 'select id from share_kit_posts', false);
select from pg_temp.check_sql('1.3 anon reads nothing', 'anon', null, 'select id from share_kit_posts', false);

-- Create
select from pg_temp.check_sql('2.1 sale creates a draft', 'authenticated', :sale,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url) values ('00000000-0000-4000-8000-000000000003', 'deal', 'x', 'X', '/uu-dai/x', 'zalo', 'Nội dung', 'uu-dai-x', 'https://www.minhviettravel.com/uu-dai/x')$q$, true);
select from pg_temp.check_sql('2.2 operation cannot create', 'authenticated', :ops,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url) values ('00000000-0000-4000-8000-000000000003', 'deal', 'x', 'X', '/uu-dai/x', 'zalo', 'Nội dung', 'uu-dai-x', 'https://www.minhviettravel.com/uu-dai/x')$q$, false);
select from pg_temp.check_sql('2.3 cannot create an already approved post', 'authenticated', :mkt,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, status) values ('00000000-0000-4000-8000-000000000003', 'deal', 'x', 'X', '/uu-dai/x', 'zalo', 'Nội dung', 'uu-dai-x', 'https://www.minhviettravel.com/uu-dai/x', 'approved')$q$, false);
select from pg_temp.check_sql('2.4 bad campaign refused', 'authenticated', :sale,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url) values ('00000000-0000-4000-8000-000000000003', 'deal', 'x', 'X', '/uu-dai/x', 'zalo', 'Nội dung', 'Tết 2027', 'https://www.minhviettravel.com/uu-dai/x')$q$, false);
select from pg_temp.check_sql('2.5 non-https link refused', 'authenticated', :sale,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url) values ('00000000-0000-4000-8000-000000000003', 'deal', 'x', 'X', '/uu-dai/x', 'zalo', 'Nội dung', 'x', 'javascript:alert(1)')$q$, false);
select pg_temp.check_after('2.6 created_by is always the caller', :sale,
  $q$insert into share_kit_posts (id, website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, created_by) values ('a5000000-0000-4000-8000-000000000009', '00000000-0000-4000-8000-000000000003', 'deal', 'x', 'X', '/uu-dai/x', 'zalo', 'Nội dung', 'x', 'https://www.minhviettravel.com/uu-dai/x', '55555555-5555-4555-8555-000000000002')$q$,
  $q$select created_by = '55555555-5555-4555-8555-000000000003' from share_kit_posts where id = 'a5000000-0000-4000-8000-000000000009'$q$);

-- Approve
select from pg_temp.check_sql('3.1 sale cannot approve', 'authenticated', :sale,
  $q$update share_kit_posts set status = 'approved' where id = 'a5000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('3.2 marketing approves a sale post', 'authenticated', :mkt,
  $q$update share_kit_posts set status = 'approved' where id = 'a5000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('3.3 marketing cannot approve own post', 'authenticated', :mkt,
  $q$update share_kit_posts set status = 'approved' where id = 'a5000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('3.4 SUPER_ADMIN may approve own post', 'authenticated', :admin,
  $q$update share_kit_posts set status = 'approved' where id = 'a5000000-0000-4000-8000-000000000005'$q$, true);
select from pg_temp.check_sql('3.5 cannot approve a draft', 'authenticated', :mkt,
  $q$update share_kit_posts set status = 'approved' where id = 'a5000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('3.6 approval records the reviewer', :mkt,
  $q$update share_kit_posts set status = 'rejected', review_note = 'Sửa tiêu đề' where id = 'a5000000-0000-4000-8000-000000000002'$q$,
  $q$select reviewed_by = '55555555-5555-4555-8555-000000000002' and reviewed_at is not null from share_kit_posts where id = 'a5000000-0000-4000-8000-000000000002'$q$);
select pg_temp.check_after('3.7 writer cannot fake the reviewer', :sale,
  $q$update share_kit_posts set caption = 'Sửa', reviewed_by = '55555555-5555-4555-8555-000000000002' where id = 'a5000000-0000-4000-8000-000000000001'$q$,
  $q$select reviewed_by is null from share_kit_posts where id = 'a5000000-0000-4000-8000-000000000001'$q$);

-- Edit after approval / share
select pg_temp.check_after('4.1 editing an approved caption sends it back to pending', :sale,
  $q$update share_kit_posts set caption = 'Đổi nội dung' where id = 'a5000000-0000-4000-8000-000000000004'$q$,
  $q$select status = 'pending' and reviewed_by is null from share_kit_posts where id = 'a5000000-0000-4000-8000-000000000004'$q$);
select from pg_temp.check_sql('4.2 cannot mark a draft as shared', 'authenticated', :sale,
  $q$update share_kit_posts set status = 'shared' where id = 'a5000000-0000-4000-8000-000000000001'$q$, false);
select pg_temp.check_after('4.3 sale marks an approved post shared', :sale,
  $q$update share_kit_posts set status = 'shared', shared_post_url = 'https://www.facebook.com/minhviet/posts/1' where id = 'a5000000-0000-4000-8000-000000000004'$q$,
  $q$select status = 'shared' and shared_by = '55555555-5555-4555-8555-000000000003' and shared_at is not null from share_kit_posts where id = 'a5000000-0000-4000-8000-000000000004'$q$);
select from pg_temp.check_sql('4.4 cannot change channel', 'authenticated', :sale,
  $q$update share_kit_posts set channel = 'tiktok' where id = 'a5000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('4.5 nobody deletes history', 'authenticated', :admin,
  $q$delete from share_kit_posts where id = 'a5000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('4.6 operation cannot update', 'authenticated', :ops,
  $q$update share_kit_posts set status = 'archived' where id = 'a5000000-0000-4000-8000-000000000001'$q$, false);

-- Seeded permissions
insert into results select '5.1 MARKETING has create + approve', count(*) = 2, count(*)::text
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'MARKETING' and p.key in ('share_kit.create', 'share_kit.approve');
insert into results select '5.2 SALES has create only', bool_and(p.key = 'share_kit.create'), string_agg(p.key, ',')
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'SALES' and p.key like 'share_kit.%';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'share_kit: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'share_kit: OK'
