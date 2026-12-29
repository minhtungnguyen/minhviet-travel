-- share_kit_telegram_done.test.sql
-- Tests for migrations/0077 (nút "Đã đăng" trong Telegram). Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('76767676-7676-4676-8676-000000000001', 'admin-t@test.local'),
  ('76767676-7676-4676-8676-000000000002', 'sale-t@test.local'),
  ('76767676-7676-4676-8676-000000000003', 'outsider-t@test.local'),
  ('76767676-7676-4676-8676-000000000004', 'mkt-t@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('76767676-7676-4676-8676-000000000001', 'Quản trị', 'ACTIVE'),
  ('76767676-7676-4676-8676-000000000002', 'Sale', 'ACTIVE'),
  ('76767676-7676-4676-8676-000000000003', 'Người ngoài', 'ACTIVE'),
  ('76767676-7676-4676-8676-000000000004', 'Marketing', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '76767676-7676-4676-8676-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '76767676-7676-4676-8676-000000000002'::uuid, id from roles where key = 'SALES' union all
select '76767676-7676-4676-8676-000000000003'::uuid, id from roles where key = 'MARKETING' union all
select '76767676-7676-4676-8676-000000000004'::uuid, id from roles where key = 'MARKETING';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '76767676-%' and id::text not like '%3';

-- The approver uses two-factor sign-in, as on production (policies/0041).
insert into auth.mfa_factors (user_id, status) values ('76767676-7676-4676-8676-000000000001', 'verified');

insert into share_kit_posts (id, website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, image_url)
select ('a7600000-0000-4000-8000-00000000000' || i)::uuid, '00000000-0000-4000-8000-000000000003', 'article', 'bai-' || i, 'Bài ' || i, '/tin-tuc/bai-' || i, 'facebook', E'Dòng một\nDòng hai ' || i, 'tin-bai', 'https://www.minhviettravel.com/tin-tuc/bai-' || i, case when i < 3 then '/anh.jpg' end
from generate_series(1, 5) i;
-- 4 was written by the marketing person themselves; 5 is archived.
alter table share_kit_posts disable trigger share_kit_posts_guard;
update share_kit_posts set created_by = '76767676-7676-4676-8676-000000000004' where id = 'a7600000-0000-4000-8000-000000000004';
alter table share_kit_posts enable trigger share_kit_posts_guard;
update share_kit_posts set status = 'archived' where id = 'a7600000-0000-4000-8000-000000000005';

create temp table results (label text, ok boolean, detail text);
create or replace function pg_temp.v(n int) returns text language sql as
  $$ select md5(caption || chr(10) || share_url || chr(10) || coalesce(image_url, '')) from share_kit_posts where id = ('a7600000-0000-4000-8000-00000000000' || n)::uuid $$;
-- Runs the button as the server does and keeps the outcome or the refusal.
create or replace function pg_temp.press(n int, who int, version text) returns text language plpgsql as $$
declare r text;
begin
  set local role service_role;
  select share_kit_mark_posted(('a7600000-0000-4000-8000-00000000000' || n)::uuid, ('76767676-7676-4676-8676-00000000000' || who)::uuid, version) into r;
  reset role;
  return r;
exception when others then reset role; return 'refused: ' || sqlerrm;
end $$;

insert into results select 'sale (no approve) is refused', r like 'refused:%', r from (select pg_temp.press(1, 2, pg_temp.v(1)) r) x;
insert into results select 'person of no organization is refused', r like 'refused:%', r from (select pg_temp.press(1, 3, pg_temp.v(1)) r) x;
insert into results select 'writer cannot approve own post', r like 'refused:%', r from (select pg_temp.press(4, 4, pg_temp.v(4)) r) x;
insert into results select 'refusals change nothing', count(*) = 2, string_agg(status, ',') from share_kit_posts where id in ('a7600000-0000-4000-8000-000000000001', 'a7600000-0000-4000-8000-000000000004') and status = 'draft';
insert into results select 'edited post is not recorded', r = 'changed', r from (select pg_temp.press(1, 1, md5('cũ')) r) x;
insert into results select 'missing version is not recorded', r = 'changed', coalesce(r, 'null') from (select pg_temp.press(1, 1, null) r) x;
insert into results select 'draft becomes shared', r = 'ok', r from (select pg_temp.press(1, 1, pg_temp.v(1)) r) x;
insert into results select 'names and times are the person who pressed', status = 'shared' and reviewed_by = '76767676-7676-4676-8676-000000000001' and shared_by = reviewed_by and reviewed_at is not null and shared_at is not null, status from share_kit_posts where id = 'a7600000-0000-4000-8000-000000000001';
insert into results select 'second press is harmless', r = 'already', r from (select pg_temp.press(1, 1, pg_temp.v(1)) r) x;
insert into results select 'post without image works', r = 'ok', r from (select pg_temp.press(3, 1, pg_temp.v(3)) r) x;
insert into results select 'archived post stays archived', r = 'gone', r from (select pg_temp.press(5, 1, pg_temp.v(5)) r) x;
-- One transaction, as the settings only live that long.
begin;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select share_kit_mark_posted('a7600000-0000-4000-8000-000000000002', '76767676-7676-4676-8676-000000000001', pg_temp.v(2));
insert into results select 'the borrowed identity is given back', auth.uid() is null and auth.jwt() = '{"role":"service_role"}'::jsonb, auth.jwt()::text;
commit;
update user_profiles set account_status = 'DISABLED' where id = '76767676-7676-4676-8676-000000000001';
insert into results select 'disabled account is refused', r like 'refused:%', r from (select pg_temp.press(4, 1, pg_temp.v(4)) r) x;
insert into results select 'only the server may call it', not has_function_privilege('authenticated', 'share_kit_mark_posted(uuid, uuid, text)', 'execute') and not has_function_privilege('anon', 'share_kit_mark_posted(uuid, uuid, text)', 'execute'), '';

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where ok is not true) then raise exception 'share_kit_telegram_done: % failure(s)', (select count(*) from results where ok is not true); end if;
end $$;
\echo 'share_kit_telegram_done: OK'
