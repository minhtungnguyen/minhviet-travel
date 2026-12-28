-- content_hub.test.sql
-- RLS + workflow-guard tests for migrations/0020_content_hub.sql and
-- policies/0008_content_hub_policies.sql. Statements under test run as the
-- `authenticated`/`anon` Postgres role with a JWT `sub`, exactly like a
-- PostgREST call, i.e. the path that bypasses the application service.
--
-- Runs on a throw-away local Postgres with database/tests/run.sh and
-- database/tests/supabase_shim.sql (both added with the RBAC hardening fix,
-- branch claude/project-thread-v4lstm). Each assertion is rolled back.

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
-- Fixtures (as owner: no RLS, guard trigger skips because auth.uid() is null)
-- uuids: c1 manager, c2 marketing, c3 viewer, c4 no role
-- ---------------------------------------------------------------------------
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000c2'),
  ('00000000-0000-0000-0000-0000000000c3'), ('00000000-0000-0000-0000-0000000000c4');
insert into user_profiles (id, display_name, account_status) values
  ('00000000-0000-0000-0000-0000000000c1', 'c-manager', 'ACTIVE'),
  ('00000000-0000-0000-0000-0000000000c2', 'c-marketing', 'ACTIVE'),
  ('00000000-0000-0000-0000-0000000000c3', 'c-viewer', 'ACTIVE'),
  ('00000000-0000-0000-0000-0000000000c4', 'c-none', 'ACTIVE');
insert into user_roles (user_profile_id, role_id)
select u.id::uuid, r.id from (values
  ('00000000-0000-0000-0000-0000000000c1', 'MANAGER'),
  ('00000000-0000-0000-0000-0000000000c2', 'MARKETING'),
  ('00000000-0000-0000-0000-0000000000c3', 'VIEWER')
) u(id, key) join roles r on r.key = u.key;

insert into content_articles (id, website_id, locale, slug, primary_category_id, status, title, published_at)
select x.id::uuid, w.id, 'vi', x.slug, c.id, x.status::cms_lifecycle_status, x.title, x.published_at::timestamptz
from websites w
join content_categories c on c.website_id = w.id and c.slug = 'du-lich-viet-nam'
cross join (values
  ('00000000-0000-0000-0000-00000000a001', 'bai-nhap', 'DRAFT', 'Bài nháp', null),
  ('00000000-0000-0000-0000-00000000a002', 'bai-da-dang', 'PUBLISHED', 'Bài đã đăng', '2026-01-01T00:00:00Z'),
  ('00000000-0000-0000-0000-00000000a003', 'bai-hen-gio', 'SCHEDULED', 'Bài hẹn giờ', '2099-01-01T00:00:00Z'),
  ('00000000-0000-0000-0000-00000000a004', 'bai-cho-duyet', 'IN_REVIEW', 'Bài chờ duyệt', null)
) x(id, slug, status, title, published_at)
where lower(w.domain) = 'minhviettravel.com';

insert into seo_metadata (website_id, locale, entity_type, entity_id, title, slug)
select a.website_id, 'vi', 'content_article', a.id, 'SEO ' || a.title, 'seo-' || a.slug
from content_articles a where a.id in ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000a002');

\set mgr  '''00000000-0000-0000-0000-0000000000c1'''
\set mkt  '''00000000-0000-0000-0000-0000000000c2'''
\set view '''00000000-0000-0000-0000-0000000000c3'''
\set none '''00000000-0000-0000-0000-0000000000c4'''
\set draft     '''00000000-0000-0000-0000-00000000a001'''
\set published '''00000000-0000-0000-0000-00000000a002'''
\set review    '''00000000-0000-0000-0000-00000000a004'''

\o /dev/null

-- 1. Seeds ---------------------------------------------------------------------
insert into test_results select '1.01 eight categories seeded for minhviettravel.com',
  (select count(*) from content_categories c join websites w on w.id = c.website_id where lower(w.domain) = 'minhviettravel.com' and c.slug not in ('uu-dai', 've-vui-choi', 'hai-phong') and c.parent_id is null) = 8, null;
insert into test_results select '1.01b Hải Phòng (seed 0074) sits after Du lịch Việt Nam with four children',
  (select count(*) from content_categories k join content_categories p on p.id = k.parent_id where p.slug = 'hai-phong' and p.parent_id is null) = 4
  and (select p.position - v.position from content_categories p join content_categories v on v.website_id = p.website_id and v.slug = 'du-lich-viet-nam' where p.slug = 'hai-phong') = 1, null;
insert into test_results select '1.02 SUPER_ADMIN holds every content.* permission', not exists (
  select 1 from permissions p where p.key like 'content.%' and not exists (
    select 1 from role_permissions rp join roles r on r.id = rp.role_id where r.key = 'SUPER_ADMIN' and rp.permission_id = p.id)), null;
insert into test_results select '1.03 MARKETING cannot publish by default', not exists (
  select 1 from role_permissions rp join roles r on r.id = rp.role_id join permissions p on p.id = rp.permission_id
  where r.key = 'MARKETING' and p.key = 'content.article.publish'), null;

-- 2. Anonymous reads --------------------------------------------------------------
select ctests.check('2.01 anon sees published article', null, 'anon',
  format('select 1 from content_articles where id = %L', :published), true, 1);
select ctests.check('2.02 anon cannot see draft', null, 'anon',
  format('select 1 from content_articles where id = %L', :draft), true, 0);
select ctests.check('2.03 anon cannot see scheduled article before its time', null, 'anon',
  'select 1 from content_articles where slug = ''bai-hen-gio''', true, 0);
select ctests.check('2.04 anon cannot read SEO metadata of a draft', null, 'anon',
  format('select 1 from seo_metadata where entity_id = %L', :draft), true, 0);
select ctests.check('2.05 anon can read SEO metadata of a published article', null, 'anon',
  format('select 1 from seo_metadata where entity_id = %L', :published), true, 1);
select ctests.check('2.06 anon still reads SEO metadata of other entity types', null, 'anon',
  'select 1 from seo_metadata where entity_type = ''cms_page'' limit 1', true, 1);
select ctests.check('2.07 anon cannot insert an article', null, 'anon',
  format('insert into content_articles (website_id, locale, slug, primary_category_id, title) select website_id, locale, ''x'', primary_category_id, ''x'' from content_articles where id = %L', :published), false);
select ctests.check('2.08 anon cannot read revisions', null, 'anon',
  'select 1 from content_article_revisions', true, 0);

-- 3. Staff reads --------------------------------------------------------------------
select ctests.check('3.01 viewer (content.article.read) sees drafts', :view, 'authenticated',
  format('select 1 from content_articles where id = %L', :draft), true, 1);
select ctests.check('3.02 user without role cannot see drafts', :none, 'authenticated',
  format('select 1 from content_articles where id = %L', :draft), true, 0);

-- 4. Writes and workflow guard (PostgREST bypass of the service layer) -------------
select ctests.check('4.01 marketing creates a draft', :mkt, 'authenticated',
  format('insert into content_articles (website_id, locale, slug, primary_category_id, title) select website_id, locale, ''bai-moi'', primary_category_id, ''Bài mới'' from content_articles where id = %L', :draft), true, 1);
select ctests.check('4.02 marketing cannot insert an already-published article', :mkt, 'authenticated',
  format('insert into content_articles (website_id, locale, slug, primary_category_id, title, status, published_at) select website_id, locale, ''bai-lau'', primary_category_id, ''Lậu'', ''PUBLISHED'', now() from content_articles where id = %L', :draft), false);
select ctests.check('4.03 marketing edits a draft', :mkt, 'authenticated',
  format('update content_articles set title = ''Sửa'' where id = %L', :draft), true, 1);
select ctests.check('4.04 marketing submits for review', :mkt, 'authenticated',
  format('update content_articles set status = ''IN_REVIEW'' where id = %L', :draft), true, 1);
select ctests.check('4.05 marketing cannot publish directly', :mkt, 'authenticated',
  format('update content_articles set status = ''PUBLISHED'', published_at = now() where id = %L', :draft), false);
select ctests.check('4.06 marketing cannot approve', :mkt, 'authenticated',
  format('update content_articles set status = ''APPROVED'' where id = %L', :review), false);
select ctests.check('4.07 marketing cannot edit a live article', :mkt, 'authenticated',
  format('update content_articles set title = ''Đổi'' where id = %L', :published), false);
-- policies/0010: changing the promotion data of a live article is a publish action too.
select ctests.check('4.07b marketing cannot change the deal of a live article', :mkt, 'authenticated',
  format('update content_articles set deal = ''{"group":"khac","badge":"x","endsAt":"2099-01-01T00:00:00Z"}''::jsonb where id = %L', :published), false);
select ctests.check('4.07c deal without a deadline is rejected', :mgr, 'authenticated',
  format('update content_articles set deal = ''{"badge":"x"}''::jsonb where id = %L', :draft), false);
select ctests.check('4.08 marketing cannot unpublish', :mkt, 'authenticated',
  format('update content_articles set status = ''ARCHIVED'' where id = %L', :published), false);
select ctests.check('4.09 marketing cannot soft-delete', :mkt, 'authenticated',
  format('update content_articles set deleted_at = now() where id = %L', :draft), false);
select ctests.check('4.10 manager approves', :mgr, 'authenticated',
  format('update content_articles set status = ''APPROVED'' where id = %L', :review), true, 1);
select ctests.check('4.11 manager publishes', :mgr, 'authenticated',
  format('update content_articles set status = ''PUBLISHED'', published_at = now() where id = %L', :review), true, 1);
select ctests.check('4.12 manager edits a live article', :mgr, 'authenticated',
  format('update content_articles set title = ''Đổi'' where id = %L', :published), true, 1);
select ctests.check('4.13 viewer cannot edit', :view, 'authenticated',
  format('update content_articles set title = ''x'' where id = %L', :draft), false);
select ctests.check('4.14 nobody hard-deletes articles', :mgr, 'authenticated',
  format('delete from content_articles where id = %L', :draft), false);

-- 5. Slug namespace (category vs article) ------------------------------------------
select ctests.check('5.01 article slug equal to a category slug is rejected', :mkt, 'authenticated',
  format('insert into content_articles (website_id, locale, slug, primary_category_id, title) select website_id, locale, ''visa'', primary_category_id, ''x'' from content_articles where id = %L', :draft), false);
select ctests.check('5.02 category slug equal to an article slug is rejected', :mgr, 'authenticated',
  format('insert into content_categories (website_id, locale, slug, name) select website_id, locale, ''bai-da-dang'', ''x'' from content_articles where id = %L', :draft), false);

-- 6. Revisions are append-only ------------------------------------------------------
select ctests.check('6.01 editor appends a revision', :mkt, 'authenticated',
  format('insert into content_article_revisions (article_id, revision_number, snapshot) values (%L, 1, ''{}'')', :draft), true, 1);
insert into content_article_revisions (article_id, revision_number, snapshot) values (:draft, 99, '{}');
select ctests.check('6.02 revisions cannot be edited', :mgr, 'authenticated',
  'update content_article_revisions set snapshot = ''{"x":1}''', false);
select ctests.check('6.03 revisions cannot be deleted', :mgr, 'authenticated',
  'delete from content_article_revisions', false);

-- 7. Old slugs: public 301 lookup without leaking drafts ----------------------------
insert into slug_history (website_id, entity_type, entity_id, old_locale, old_slug)
select website_id, 'content_article', id, 'vi', 'slug-cu-' || slug from content_articles
where id in (:published, :draft);
select ctests.check('7.01 anon finds the old slug of a published article', null, 'anon',
  format('select 1 from slug_history where entity_id = %L', :published), true, 1);
select ctests.check('7.02 anon cannot see old slugs of a draft', null, 'anon',
  format('select 1 from slug_history where entity_id = %L', :draft), true, 0);

select ctests.check('7.03 publisher records an old slug', :mgr, 'authenticated',
  format('insert into slug_history (website_id, entity_type, entity_id, old_locale, old_slug) select website_id, ''content_article'', id, ''vi'', ''cu'' from content_articles where id = %L', :published), true, 1);
select ctests.check('7.04 editor without publish cannot write slug history', :mkt, 'authenticated',
  format('insert into slug_history (website_id, entity_type, entity_id, old_locale, old_slug) select website_id, ''content_article'', id, ''vi'', ''cu'' from content_articles where id = %L', :published), false);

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
    raise exception 'Content Hub tests failed';
  end if;
end $$;
