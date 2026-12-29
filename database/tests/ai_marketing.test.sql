-- ai_marketing.test.sql
-- RLS + trigger tests for migrations/0056_ai_marketing.sql,
-- policies/0037 and seeds/0066. Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- 1 SUPER_ADMIN, 1 MARKETING (run + manage), 1 CONTENT_WRITER (run), 1 SALES (nothing here)
insert into auth.users (id, email) values
  ('56565656-5656-4565-8565-000000000001', 'admin-m@test.local'),
  ('56565656-5656-4565-8565-000000000002', 'mkt-m@test.local'),
  ('56565656-5656-4565-8565-000000000003', 'writer-m@test.local'),
  ('56565656-5656-4565-8565-000000000004', 'sale-m@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('56565656-5656-4565-8565-000000000001', 'Quản trị', 'ACTIVE'),
  ('56565656-5656-4565-8565-000000000002', 'Marketing', 'ACTIVE'),
  ('56565656-5656-4565-8565-000000000003', 'Người viết', 'ACTIVE'),
  ('56565656-5656-4565-8565-000000000004', 'Sale', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select '56565656-5656-4565-8565-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN' union all
select '56565656-5656-4565-8565-000000000002'::uuid, id from roles where key = 'MARKETING' union all
select '56565656-5656-4565-8565-000000000003'::uuid, id from roles where key = 'CONTENT_WRITER' union all
select '56565656-5656-4565-8565-000000000004'::uuid, id from roles where key = 'SALES';
insert into user_organization_memberships (user_profile_id, organization_id)
select id, '00000000-0000-4000-8000-000000000001' from user_profiles where id::text like '56565656-%';

-- Jobs written as the worker (postgres, no auth.uid()): j1 ready (by writer), j2 failed (by writer), j3 failed (by marketing)
insert into ai_marketing_jobs (id, website_id, kind, topic_id, channels, status, result, cost_usd, created_by) values
  ('a6000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'news', (select id from ai_marketing_topics order by sort_order limit 1), '{web,facebook}', 'ready', '{"article":{"title":"Visa"}}', 0.05, '56565656-5656-4565-8565-000000000003'),
  ('a6000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'news', null, '{web}', 'failed', null, 0, '56565656-5656-4565-8565-000000000003'),
  ('a6000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'news', null, '{web}', 'failed', null, 0, '56565656-5656-4565-8565-000000000002');
update ai_marketing_jobs set error = 'Lỗi thử' where status = 'failed';
insert into ai_marketing_citations (website_id, job_id, url, domain, tier) values
  ('00000000-0000-4000-8000-000000000003', 'a6000000-0000-4000-8000-000000000001', 'https://japan.travel/vi/news/1', 'japan.travel', 'official');
insert into content_articles (id, website_id, locale, slug, primary_category_id, status, title)
select 'a6000000-0000-4000-8000-0000000000a1'::uuid, w.id, 'vi', 'ai-visa', c.id, 'DRAFT', 'Bài nháp AI'
from websites w join content_categories c on c.website_id = w.id and c.slug = 'du-lich-viet-nam'
where w.id = '00000000-0000-4000-8000-000000000003';
insert into share_kit_posts (id, website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, status) values
  ('a6000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000003', 'hotel', 'ks-a', 'Khách sạn A', '/khach-san/ks-a', 'google_business', 'Bài thử', 'ks-a', 'https://www.minhviettravel.com/khach-san/ks-a', 'draft');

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

\set admin '''56565656-5656-4565-8565-000000000001'''
\set mkt '''56565656-5656-4565-8565-000000000002'''
\set writer '''56565656-5656-4565-8565-000000000003'''
\set sale '''56565656-5656-4565-8565-000000000004'''

-- Seed data
insert into results select '0.1 seed: sources', count(*) >= 20, count(*)::text from ai_marketing_sources;
insert into results select '0.2 seed: topics', count(*) = 11, count(*)::text from ai_marketing_topics;
insert into results select '0.3 topics: news window defaults to 10 days', bool_and(news_max_age_days = 10), min(news_max_age_days)::text from ai_marketing_topics;

-- Sources / topics
select from pg_temp.check_sql('1.1 anon cannot read sources', 'anon', null, $q$select 1 from ai_marketing_sources$q$, false);
select from pg_temp.check_sql('1.2 writer reads sources', 'authenticated', :writer, $q$select 1 from ai_marketing_sources$q$, true);
select from pg_temp.check_sql('1.3 sale cannot read sources', 'authenticated', :sale, $q$select 1 from ai_marketing_sources$q$, false);
select from pg_temp.check_sql('1.4 writer cannot add a source', 'authenticated', :writer,
  $q$insert into ai_marketing_sources (website_id, domain, name) values ('00000000-0000-4000-8000-000000000003', 'example.com', 'X')$q$, false);
select from pg_temp.check_sql('1.5 marketing adds a source', 'authenticated', :mkt,
  $q$insert into ai_marketing_sources (website_id, domain, name, tier) values ('00000000-0000-4000-8000-000000000003', 'example.com', 'X', 'news')$q$, true);
select from pg_temp.check_sql('1.6 a URL is not a domain', 'authenticated', :mkt,
  $q$insert into ai_marketing_sources (website_id, domain, name) values ('00000000-0000-4000-8000-000000000003', 'https://example.com/a', 'X')$q$, false);
select from pg_temp.check_sql('1.7 marketing edits a topic', 'authenticated', :mkt,
  $q$update ai_marketing_topics set posts_per_week = 5 where sort_order = 1$q$, true);
select from pg_temp.check_sql('1.8 writer cannot edit a topic', 'authenticated', :writer,
  $q$update ai_marketing_topics set posts_per_week = 5 where sort_order = 1$q$, false);
select from pg_temp.check_sql('1.9 unknown channel refused', 'authenticated', :mkt,
  $q$update ai_marketing_topics set channels = '{web,myspace}' where sort_order = 1$q$, false);
select from pg_temp.check_sql('1.10 marketing deletes a topic', 'authenticated', :mkt,
  $q$delete from ai_marketing_topics where sort_order = 11$q$, true);
select pg_temp.check_after('1.11 editor is recorded, creator kept', :mkt,
  $q$update ai_marketing_topics set brief = 'Mới' where sort_order = 2$q$,
  $q$select updated_by = '56565656-5656-4565-8565-000000000002' and created_by is null from ai_marketing_topics where sort_order = 2$q$);

-- Jobs
select pg_temp.check_after('2.1 writer starts a job: forced to queued, no fake output', :writer,
  $q$insert into ai_marketing_jobs (website_id, kind, source_type, source_ref, status, result, cost_usd, created_by) values ('00000000-0000-4000-8000-000000000003', 'product', 'group_tour', 'nhat-ban', 'ready', '{"a":1}', 9, '56565656-5656-4565-8565-000000000002')$q$,
  $q$select status = 'queued' and result is null and cost_usd = 0 and created_by = '56565656-5656-4565-8565-000000000003' from ai_marketing_jobs where source_ref = 'nhat-ban'$q$);
select from pg_temp.check_sql('2.2 product job needs a source', 'authenticated', :writer,
  $q$insert into ai_marketing_jobs (website_id, kind) values ('00000000-0000-4000-8000-000000000003', 'product')$q$, false);
select from pg_temp.check_sql('2.3 sale cannot start a job', 'authenticated', :sale,
  $q$insert into ai_marketing_jobs (website_id, kind) values ('00000000-0000-4000-8000-000000000003', 'news')$q$, false);
select from pg_temp.check_sql('2.4 cannot edit AI output', 'authenticated', :admin,
  $q$update ai_marketing_jobs set result = '{"article":{"title":"Sửa"}}' where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('2.5 cannot edit cost', 'authenticated', :admin,
  $q$update ai_marketing_jobs set cost_usd = 0 where id = 'a6000000-0000-4000-8000-000000000001'$q$, false);
select from pg_temp.check_sql('2.6 owner re-runs own failed job', 'authenticated', :writer,
  $q$update ai_marketing_jobs set status = 'queued', error = null where id = 'a6000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('2.7 writer cannot re-run someone else''s job', 'authenticated', :writer,
  $q$update ai_marketing_jobs set status = 'queued', error = null where id = 'a6000000-0000-4000-8000-000000000003'$q$, false);
select from pg_temp.check_sql('2.8 manager re-runs any failed job', 'authenticated', :mkt,
  $q$update ai_marketing_jobs set status = 'queued', error = null where id = 'a6000000-0000-4000-8000-000000000002'$q$, true);
select from pg_temp.check_sql('2.9 cannot mark a failed job done', 'authenticated', :writer,
  $q$update ai_marketing_jobs set status = 'done' where id = 'a6000000-0000-4000-8000-000000000002'$q$, false);
select pg_temp.check_after('2.10 link the draft article and mark done', :writer,
  $q$update ai_marketing_jobs set article_id = 'a6000000-0000-4000-8000-0000000000a1', status = 'done' where id = 'a6000000-0000-4000-8000-000000000001'$q$,
  $q$select status = 'done' and article_id is not null from ai_marketing_jobs where id = 'a6000000-0000-4000-8000-000000000001'$q$);
select from pg_temp.check_sql('2.11 cannot link an article to a failed job', 'authenticated', :writer,
  $q$update ai_marketing_jobs set article_id = 'a6000000-0000-4000-8000-0000000000a1' where id = 'a6000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('2.12 nobody deletes jobs', 'authenticated', :admin,
  $q$delete from ai_marketing_jobs where id = 'a6000000-0000-4000-8000-000000000002'$q$, false);
select from pg_temp.check_sql('2.13 sale cannot read jobs', 'authenticated', :sale,
  $q$select 1 from ai_marketing_jobs$q$, false);

-- Citations
select from pg_temp.check_sql('3.1 writer reads citations', 'authenticated', :writer, $q$select 1 from ai_marketing_citations$q$, true);
select from pg_temp.check_sql('3.2 staff cannot write citations', 'authenticated', :admin,
  $q$insert into ai_marketing_citations (website_id, job_id, url, domain) values ('00000000-0000-4000-8000-000000000003', 'a6000000-0000-4000-8000-000000000001', 'https://x.com/a', 'x.com')$q$, false);
select from pg_temp.check_sql('3.3 anon cannot read citations', 'anon', null, $q$select 1 from ai_marketing_citations$q$, false);

-- Share Kit additions
select from pg_temp.check_sql('4.1 hẹn giờ a draft post', 'authenticated', :mkt,
  $q$update share_kit_posts set scheduled_at = now() + interval '1 day' where id = 'a6000000-0000-4000-8000-0000000000b1'$q$, true);
select from pg_temp.check_sql('4.2 cannot set ai_job_id after insert', 'authenticated', :mkt,
  $q$update share_kit_posts set ai_job_id = 'a6000000-0000-4000-8000-000000000001' where id = 'a6000000-0000-4000-8000-0000000000b1'$q$, false);
select from pg_temp.check_sql('4.3 new post may point to an AI job of the same website', 'authenticated', :mkt,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, ai_job_id) values ('00000000-0000-4000-8000-000000000003', 'cruise', 'dt-a', 'Du thuyền A', '/du-thuyen/dt-a', 'zalo', 'Bài', 'dt-a', 'https://www.minhviettravel.com/du-thuyen/dt-a', 'a6000000-0000-4000-8000-000000000001')$q$, true);
select from pg_temp.check_sql('4.4 unknown channel still refused', 'authenticated', :mkt,
  $q$insert into share_kit_posts (website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url) values ('00000000-0000-4000-8000-000000000003', 'hotel', 'x', 'X', '/x', 'myspace', 'Bài', 'x', 'https://www.minhviettravel.com/x')$q$, false);

-- Seeded permissions
insert into results select '5.1 CONTENT_WRITER has run only', bool_and(p.key = 'ai_marketing.run'), string_agg(p.key, ',')
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'CONTENT_WRITER' and p.key like 'ai_marketing.%';
insert into results select '5.2 SALES has none', count(*) = 0, count(*)::text
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'SALES' and p.key like 'ai_marketing.%';
insert into results select '5.3 MARKETING has run + manage', count(*) = 2, count(*)::text
  from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'MARKETING' and p.key in ('ai_marketing.run', 'ai_marketing.manage');

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results order by label;
do $$ begin
  if exists (select 1 from results where not ok) then raise exception 'ai_marketing: % failure(s)', (select count(*) from results where not ok); end if;
end $$;
\echo 'ai_marketing: OK'
