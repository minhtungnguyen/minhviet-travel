-- share_post_code.test.sql
-- Mã bài (migrations/0075): generated for every insert, unique, fixed, and
-- never counted as a content change. Throw-away local Postgres only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('75757575-7575-4575-8575-000000000001', 'mkt-code@test.local'),
  ('75757575-7575-4575-8575-000000000002', 'ops-code@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('75757575-7575-4575-8575-000000000001', 'Marketing', 'ACTIVE'),
  ('75757575-7575-4575-8575-000000000002', 'Điều hành', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '75757575-7575-4575-8575-000000000001'::uuid, id from roles where key = 'MARKETING' union all
select '75757575-7575-4575-8575-000000000002'::uuid, id from roles where key = 'OPERATION';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '75757575-%';

create temp table results (label text, ok boolean, detail text);
grant all on results to authenticated;

-- 1. A signed-in writer inserts; the code they send is ignored.
select set_config('request.jwt.claim.sub', '75757575-7575-4575-8575-000000000001', false);
set role authenticated;
insert into share_kit_posts (id, website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, status, post_code)
values ('a7500000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'article', 'bai-ma', 'Bài mã', '/tin-tuc/bai-ma', 'facebook', 'Bài thử', 'tin-bai-ma', 'https://www.minhviettravel.com/tin-tuc/bai-ma', 'pending', 'ZZ99');
reset role;
insert into results select 'writer gets a generated code', post_code ~ '^[A-Z]{2}[2-9]{2}$' and post_code <> 'ZZ99', post_code from share_kit_posts where id = 'a7500000-0000-4000-8000-000000000001';

-- 2. Code cannot be changed, and trying does not touch the status.
create temp table before_code as select post_code, status from share_kit_posts where id = 'a7500000-0000-4000-8000-000000000001';
set role authenticated;
update share_kit_posts set post_code = 'AA22' where id = 'a7500000-0000-4000-8000-000000000001';
reset role;
insert into results select 'code stays fixed', p.post_code = b.post_code and p.status = b.status, p.post_code || ' ' || p.status from share_kit_posts p, before_code b where p.id = 'a7500000-0000-4000-8000-000000000001';

-- 3. Service-role path (no auth.uid) and uniqueness over many posts.
select set_config('request.jwt.claim.sub', '', false);
insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url)
select '00000000-0000-4000-8000-000000000003', 'article', 'bai-' || i, 'Bài ' || i, '/tin-tuc/bai-' || i, 'zalo', 'Bài', 'tin-bai', 'https://www.minhviettravel.com/' from generate_series(1, 2000) i;
insert into results select '2000 posts, all codes different', count(*) = count(distinct post_code) and count(*) >= 2001, count(distinct post_code)::text from share_kit_posts;
insert into results select 'no code reads like a flight or km', count(*) = 0, count(*)::text from share_kit_posts where left(post_code, 2) in ('VN', 'QH', 'KM', 'XE', 'MV', 'TE');

-- 4. Existing posts get a code without losing approval or their time stamp.
alter table share_kit_posts disable trigger all;
update share_kit_posts set post_code = null, status = 'approved', updated_at = '2026-12-01' where id = 'a7500000-0000-4000-8000-000000000001';
alter table share_kit_posts enable trigger all;
alter table share_kit_posts disable trigger share_kit_posts_guard;
update share_kit_posts set post_code = null where post_code is null;
alter table share_kit_posts enable trigger share_kit_posts_guard;
insert into results select 'backfill keeps status and time', post_code is not null and status = 'approved' and updated_at = '2026-12-01', status from share_kit_posts where id = 'a7500000-0000-4000-8000-000000000001';

-- 5. Nobody can call the generator directly.
insert into results select 'generator is not callable by staff or visitors',
  not has_function_privilege('authenticated', 'new_share_post_code(uuid)', 'execute') and not has_function_privilege('anon', 'new_share_post_code(uuid)', 'execute'), '';

-- 6. Contact clicks: the new columns follow the table's rules.
insert into contact_click_events (website_id, channel, page_path, utm_campaign, utm_content)
values ('00000000-0000-4000-8000-000000000003', 'zalo', '/thu-ma-bai', 'tin-bai-ma', 'HQ47');
do $$
declare n bigint;
begin
  set local role anon;
  begin
    select count(*) into n from contact_click_events where page_path = '/thu-ma-bai';
  exception when insufficient_privilege then n := 0;
  end;
  reset role;
  insert into results values ('visitors cannot read clicks', n = 0, n::text);
end $$;

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'share_post_code: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'share_post_code: OK'
