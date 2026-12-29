-- trash_restore.test.sql
-- The shared trash (/admin/thung-rac) deletes and restores with the staff
-- member's own rights: no table needs new SQL for it, and these tests keep it
-- that way. Restored rows come back as drafts or switched off (lib/trash).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into auth.users (id, email) values
  ('11111111-1111-4111-8111-000000000001', 'manager@test.local'),
  ('11111111-1111-4111-8111-000000000002', 'nobody@test.local');
insert into user_profiles (id, display_name, account_status) values
  ('11111111-1111-4111-8111-000000000001', 'QL', 'ACTIVE'),
  ('11111111-1111-4111-8111-000000000002', 'NV', 'ACTIVE');
insert into user_organization_memberships (user_profile_id, organization_id, status)
select p.id, o.id, 'ACTIVE' from user_profiles p cross join organizations o;
insert into user_roles (user_profile_id, role_id)
select '11111111-1111-4111-8111-000000000001'::uuid, id from roles where key = 'SUPER_ADMIN';

\set web '''00000000-0000-4000-8000-000000000003'''
\set staff '''11111111-1111-4111-8111-000000000001'''
\set other '''11111111-1111-4111-8111-000000000002'''

-- One published / switched-on row per table, all called 'thu-rac'.
insert into content_articles (website_id, locale, title, slug, primary_category_id, status, published_at)
select :web, 'vi', 'thu-rac', 'thu-rac', id, 'PUBLISHED', now() from content_categories where website_id = :web limit 1;
insert into group_tours (website_id, market, slug, name, route, summary, region, duration_days, duration_nights, status)
values (:web, 'DOMESTIC', 'thu-rac', 'thu-rac', 'A - B', 'x', 'Miền Bắc', 2, 1, 'PUBLISHED');
insert into showroom_items (website_id, kind, area_id, slug, name, summary, status)
select :web, kind, id, 'thu-rac', 'thu-rac', 'x', 'PUBLISHED' from showroom_areas where kind = 'CRUISE' limit 1;
insert into combos (website_id, slug, name, destination, status) values (:web, 'thu-rac', 'thu-rac', 'Phú Quốc', 'PUBLISHED');
insert into promo_banners (website_id, placement, name, image_desktop, alt, link_url, is_active)
select :web, (enum_range(null::promo_banner_placement))[1], 'thu-rac', '/images/x.jpg', 'x', '/uu-dai', true;
insert into partners (website_id, name, category, is_active)
select :web, 'thu-rac', (enum_range(null::partner_category))[1], true;
insert into page_comments (website_id, page_path, author_name, body, status) values (:web, '/tours', 'thu-rac', 'x', 'APPROVED');

create temp table kinds (tbl text, key_col text, trash text, restored text);
insert into kinds values
  ('content_articles', 'title', 'updated_at = now()', $$status = 'DRAFT', scheduled_publish_at = null$$),
  ('group_tours', 'name', $$status = 'ARCHIVED'$$, $$status = 'DRAFT'$$),
  ('showroom_items', 'name', $$status = 'ARCHIVED'$$, $$status = 'DRAFT'$$),
  ('combos', 'name', $$status = 'ARCHIVED'$$, $$status = 'DRAFT'$$),
  ('promo_banners', 'name', 'is_active = false', 'is_active = false'),
  ('partners', 'name', 'is_active = false', 'is_active = false'),
  ('page_comments', 'author_name', 'moderated_at = now()', $$status = 'PENDING'$$);
create temp table results (label text, ok boolean, detail text);

-- Rows touched as that person; -1 = refused with an error. The change stays.
create or replace function pg_temp.as_user(role_name text, uid text, sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid, ''), true);
  perform set_config('request.jwt.claims', case when uid is null then '' else jsonb_build_object('sub', uid, 'aal', 'aal2')::text end, true);
  begin
    execute format('set local role %I', role_name);
    execute sql;
    get diagnostics n = row_count;
  exception when insufficient_privilege then n := -1;
  end;
  reset role;
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
  return n;
end $$;

do $$
declare
  k record; n bigint; staff text := '11111111-1111-4111-8111-000000000001'; other text := '11111111-1111-4111-8111-000000000002';
  row_id uuid; seen text; del text; res text;
begin
  for k in select * from kinds loop
    -- By id: visitors may not read every column.
    execute format('select id from %I where %I = %L', k.tbl, k.key_col, 'thu-rac') into strict row_id;
    seen := format('select id from %I where id = %L', k.tbl, row_id);
    del := format('update %I set deleted_at = now(), %s where %I = %L', k.tbl, k.trash, k.key_col, 'thu-rac');
    res := format('update %I set deleted_at = null, %s where %I = %L and deleted_at is not null', k.tbl, k.restored, k.key_col, 'thu-rac');
    n := pg_temp.as_user('anon', null, seen);
    insert into results values (k.tbl || ': visitors see it before', n = 1, n::text);
    n := pg_temp.as_user('authenticated', other, del);
    insert into results values (k.tbl || ': no right, no delete', n <= 0, n::text);
    n := pg_temp.as_user('authenticated', staff, del);
    insert into results values (k.tbl || ': staff move it to the trash', n = 1, n::text);
    n := pg_temp.as_user('anon', null, seen);
    insert into results values (k.tbl || ': gone for visitors', n = 0, n::text);
    n := pg_temp.as_user('authenticated', staff, seen);
    insert into results values (k.tbl || ': staff still see it in the trash', n = 1, n::text);
    n := pg_temp.as_user('authenticated', other, res);
    insert into results values (k.tbl || ': no right, no restore', n <= 0, n::text);
    n := pg_temp.as_user('authenticated', staff, res);
    insert into results values (k.tbl || ': staff restore it', n = 1, n::text);
    n := pg_temp.as_user('anon', null, seen);
    insert into results values (k.tbl || ': restored is not on the website', n = 0, n::text);
  end loop;
end $$;

select label, case when ok then 'PASS' else 'FAIL' end as result, detail from results where not ok;
do $$ begin
  if (select count(*) from results) <> 56 or exists (select 1 from results where not ok) then raise exception 'trash_restore tests failed'; end if;
end $$;
