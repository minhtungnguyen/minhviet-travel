-- content_service_topics.test.sql
-- RLS tests for migrations/0047_content_service_topics.sql +
-- policies/0030_content_service_topics_policies.sql + seeds/0047.
-- Statements run as `anon` / `authenticated` with a JWT sub (PostgREST path).

\set ON_ERROR_STOP 1
set client_min_messages = warning;

create schema if not exists ctests;
create temp table test_results (label text, ok boolean, detail text);
create or replace function ctests.run_as(uid uuid, db_role text, sql text)
returns bigint
language plpgsql
as $$
declare
  n bigint;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  perform set_config('role', db_role, true);
  execute sql;
  get diagnostics n = row_count;
  perform set_config('role', 'none', true);
  perform set_config('request.jwt.claim.sub', '', true);
  return n;
end;
$$;

create or replace function ctests.attempt(uid uuid, db_role text, sql text, out outcome text, out rows bigint)
language plpgsql
as $$
declare
  d text;
begin
  begin
    rows := ctests.run_as(uid, db_role, sql);
    raise exception using message = 'ctests.rollback', detail = rows::text;
  exception
    when others then
      if sqlstate = 'P0001' and sqlerrm = 'ctests.rollback' then
        get stacked diagnostics d = pg_exception_detail;
        outcome := 'ok';
        rows := d::bigint;
      else
        outcome := 'error: ' || sqlstate || ' ' || sqlerrm;
        rows := 0;
      end if;
  end;
end;
$$;

-- expected_rows = null: just "succeeded"; 0 = "allowed but saw nothing".
create or replace function ctests.check(label text, uid uuid, db_role text, sql text, expect_ok boolean, expected_rows bigint default null)
returns void
language plpgsql
as $$
declare
  r record;
  passed boolean;
begin
  select * into r from ctests.attempt(uid, db_role, sql);
  if expect_ok then
    passed := r.outcome = 'ok' and (expected_rows is null or r.rows = expected_rows);
  else
    passed := r.outcome <> 'ok' or r.rows = 0;
  end if;
  insert into test_results values (label, passed, case when r.outcome = 'ok' then 'rows=' || r.rows else r.outcome end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Fixtures: d1 manager, d2 marketing, d3 viewer, d4 manager without org membership
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2'),
  ('00000000-0000-0000-0000-0000000000d3'), ('00000000-0000-0000-0000-0000000000d4');
insert into user_profiles (id, display_name, account_status) values
  ('00000000-0000-0000-0000-0000000000d1', 'd-manager', 'ACTIVE'),
  ('00000000-0000-0000-0000-0000000000d2', 'd-marketing', 'ACTIVE'),
  ('00000000-0000-0000-0000-0000000000d3', 'd-viewer', 'ACTIVE'),
  ('00000000-0000-0000-0000-0000000000d4', 'd-outsider', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select u.id::uuid, r.id from (values
  ('00000000-0000-0000-0000-0000000000d1', 'MANAGER'),
  ('00000000-0000-0000-0000-0000000000d2', 'MARKETING'),
  ('00000000-0000-0000-0000-0000000000d3', 'VIEWER'),
  ('00000000-0000-0000-0000-0000000000d4', 'MANAGER')
) u(id, key) join roles r on r.key = u.key;
insert into user_organization_memberships (user_profile_id, organization_id)
select p.id, b.organization_id from user_profiles p
cross join websites w join brands b on b.id = w.brand_id
where lower(w.domain) = 'minhviettravel.com' and p.id::text in (
  '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d3');

insert into content_articles (id, website_id, locale, slug, primary_category_id, status, title, published_at)
select x.id::uuid, w.id, 'vi', x.slug, c.id, x.status::cms_lifecycle_status, x.title, x.published_at::timestamptz
from websites w
join content_categories c on c.website_id = w.id and c.slug = 've-may-bay'
cross join (values
  ('00000000-0000-0000-0000-00000000b001', 'chu-de-nhap', 'DRAFT', 'Nháp vé máy bay', null),
  ('00000000-0000-0000-0000-00000000b002', 'chu-de-da-dang', 'PUBLISHED', 'Đã đăng vé máy bay', '2026-01-01T00:00:00Z'),
  ('00000000-0000-0000-0000-00000000b003', 'chu-de-hen-gio', 'SCHEDULED', 'Hẹn giờ', '2099-01-01T00:00:00Z')
) x(id, slug, status, title, published_at)
where lower(w.domain) = 'minhviettravel.com';
-- Re-run the backfill part of the seed now that articles exist (idempotent).
\ir ../seeds/0047_content_service_topics.sql
\ir ../seeds/0047_content_service_topics.sql
insert into content_service_topics (website_id, key, name, status)
select id, 'chu-de-tat', 'Chủ đề đã tắt', 'INACTIVE' from websites where lower(domain) = 'minhviettravel.com';

\set mgr  '''00000000-0000-0000-0000-0000000000d1'''
\set mkt  '''00000000-0000-0000-0000-0000000000d2'''
\set view '''00000000-0000-0000-0000-0000000000d3'''
\set outsider '''00000000-0000-0000-0000-0000000000d4'''
\set draft     '''00000000-0000-0000-0000-00000000b001'''
\set published '''00000000-0000-0000-0000-00000000b002'''
\set scheduled '''00000000-0000-0000-0000-00000000b003'''

\o /dev/null

-- 1. Seed -------------------------------------------------------------------------
insert into test_results select '1.01 ten topics seeded for minhviettravel.com',
  (select count(*) from content_service_topics t join websites w on w.id = t.website_id where lower(w.domain) = 'minhviettravel.com' and t.status = 'ACTIVE') = 10, null;
insert into test_results select '1.02 backfill links ve-may-bay category articles to topic ve-may-bay (once, idempotent), unclear categories left empty',
  (select count(*) from content_article_service_topics l join content_service_topics t on t.id = l.topic_id where t.key = 've-may-bay' and l.article_id::text like '00000000-0000-0000-0000-00000000b00%') = 3
  and (select count(*) from content_article_service_topics l join content_articles a on a.id = l.article_id join content_categories c on c.id = a.primary_category_id
       where c.slug in ('khach-san-du-thuyen', 'tin-minh-viet', 'du-lich-viet-nam', 'du-lich-quoc-te', 'uu-dai')) = 0, null;
insert into test_results select '1.03 primary category untouched by the backfill',
  (select count(*) from content_articles a join content_categories c on c.id = a.primary_category_id where c.slug = 've-may-bay' and a.id::text like '00000000-0000-0000-0000-00000000b00%') = 3, null;
insert into test_results select '1.04 expires_at column exists and is optional',
  exists (select 1 from information_schema.columns where table_name = 'content_articles' and column_name = 'expires_at' and is_nullable = 'YES'), null;

-- 2. Visitors -------------------------------------------------------------------------
select ctests.check('2.01 anon reads active topics', null, 'anon', 'select 1 from content_service_topics', true, 10);
select ctests.check('2.02 anon does not see inactive topics', null, 'anon', 'select 1 from content_service_topics where key = ''chu-de-tat''', true, 0);
select ctests.check('2.03 anon sees topic links of a published article', null, 'anon',
  format('select 1 from content_article_service_topics where article_id = %L', :published), true, 1);
select ctests.check('2.04 anon does not see topic links of a draft', null, 'anon',
  format('select 1 from content_article_service_topics where article_id = %L', :draft), true, 0);
select ctests.check('2.05 anon does not see topic links of a scheduled article', null, 'anon',
  format('select 1 from content_article_service_topics where article_id = %L', :scheduled), true, 0);
select ctests.check('2.06 anon cannot link a topic', null, 'anon',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''tour''', :published), false);
select ctests.check('2.07 anon cannot create a topic', null, 'anon',
  'insert into content_service_topics (website_id, key, name) select website_id, ''x'', ''x'' from content_service_topics limit 1', false);

-- 3. Staff ------------------------------------------------------------------------------
select ctests.check('3.01 viewer sees inactive topics too', :view, 'authenticated', 'select 1 from content_service_topics', true, 11);
select ctests.check('3.02 viewer sees draft links', :view, 'authenticated',
  format('select 1 from content_article_service_topics where article_id = %L', :draft), true, 1);
select ctests.check('3.03 viewer cannot link', :view, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''tour''', :draft), false);
select ctests.check('3.04 marketing links a topic to a draft', :mkt, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''tour''', :draft), true, 1);
select ctests.check('3.05 same pair twice is rejected (unique pair)', :mgr, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''ve-may-bay''', :draft), false);
select ctests.check('3.06 marketing unlinks a topic from a draft', :mkt, 'authenticated',
  format('delete from content_article_service_topics where article_id = %L', :draft), true, 1);
select ctests.check('3.07 marketing cannot change topics of a live article', :mkt, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''tour''', :published), false);
select ctests.check('3.08 marketing cannot unlink topics of a live article', :mkt, 'authenticated',
  format('delete from content_article_service_topics where article_id = %L', :published), false);
select ctests.check('3.09 manager changes topics of a live article', :mgr, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''tour''', :published), true, 1);
select ctests.check('3.10 inactive topic cannot be linked', :mgr, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''chu-de-tat''', :draft), false);
select ctests.check('3.11 manager outside the organization cannot link', :outsider, 'authenticated',
  format('insert into content_article_service_topics (article_id, topic_id) select %L, id from content_service_topics where key = ''tour''', :draft), false);
select ctests.check('3.12 taxonomy manager renames a topic', :mkt, 'authenticated',
  'update content_service_topics set name = ''Vé máy bay & hành lý'' where key = ''ve-may-bay''', true, 1);
select ctests.check('3.13 viewer cannot rename a topic', :view, 'authenticated',
  'update content_service_topics set name = ''x'' where key = ''ve-may-bay''', false);
select ctests.check('3.14 nobody deletes a topic through the API', :mgr, 'authenticated',
  'delete from content_service_topics where key = ''combo''', false);
select ctests.check('3.15 marketing sets "Hiển thị đến" on a draft', :mkt, 'authenticated',
  format('update content_articles set expires_at = now() + interval ''7 days'' where id = %L', :draft), true, 1);
select ctests.check('3.16 duplicate topic key rejected', :mgr, 'authenticated',
  'insert into content_service_topics (website_id, key, name) select website_id, ''visa'', ''Visa 2'' from content_service_topics limit 1', false);
do $$
begin
  begin
    delete from content_service_topics where key = 've-may-bay';
    insert into test_results values ('3.17 a topic in use cannot be deleted even by the owner', false, 'deleted');
  exception when foreign_key_violation or restrict_violation then
    insert into test_results values ('3.17 a topic in use cannot be deleted even by the owner', true, null);
  end;
end $$;

-- Report ------------------------------------------------------------------------------
\o
\pset footer off
select case when ok then 'PASS' else 'FAIL' end as result, label, detail
from test_results order by label;

select format('%s passed, %s failed', count(*) filter (where ok), count(*) filter (where not ok)) as summary
from test_results;

do $$
begin
  if exists (select 1 from test_results where not ok) then
    raise exception 'Content service topic tests failed';
  end if;
end $$;
