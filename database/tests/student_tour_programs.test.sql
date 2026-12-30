-- student_tour_programs.test.sql
-- Chương trình mẫu tour học sinh (migrations/0080, policies/0055). Throw-away local Postgres only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

create temp table who (who text, uid uuid);
insert into who values ('writer', '80808080-8080-4080-8080-000000000001'), ('admin', '80808080-8080-4080-8080-000000000002'), ('nobody', '80808080-8080-4080-8080-000000000003');
insert into auth.users (id, email) select uid, who || '-stp@test.local' from who;
insert into user_profiles (id, display_name, account_status) select uid, who, 'ACTIVE' from who;
insert into user_organization_memberships (user_profile_id, organization_id) select uid, '00000000-0000-4000-8000-000000000001' from who;
-- A role with cms.page.read + update but not publish, whatever the seeded roles hold.
insert into roles (key, name) values ('STP_WRITER', 'STP writer');
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r join permissions p on p.key in ('cms.page.read', 'cms.page.update') where r.key = 'STP_WRITER';
insert into user_roles (user_profile_id, role_id)
select w.uid, r.id from who w join roles r on r.key = case w.who when 'writer' then 'STP_WRITER' when 'admin' then 'SUPER_ADMIN' end;

-- No seed for this table: the programmes come from the button in Admin.
insert into student_tour_programs (website_id, slug, position, is_visible, content, draft)
select '00000000-0000-4000-8000-000000000003', 'mau-' || n, n, true, jsonb_build_object('title', 'Mẫu ' || n), jsonb_build_object('title', 'Mẫu ' || n) from generate_series(1, 3) n;

create temp table results (label text, ok boolean, detail text);
grant all on results, who to anon, authenticated;

create or replace function pg_temp.t(label text, role_name text, who_name text, sql text, expect_ok boolean)
returns void language plpgsql as $$
declare n bigint; err text := null;
begin
  begin
    perform set_config('request.jwt.claim.sub', coalesce((select uid::text from who where who = who_name), ''), true);
    execute format('set local role %I', role_name);
    execute sql;
    get diagnostics n = row_count;
    reset role;
  exception when others then
    reset role;
    err := sqlerrm;
  end;
  perform set_config('request.jwt.claim.sub', '', true);
  insert into results values (label, (err is null and coalesce(n, 0) > 0) = expect_ok, coalesce(err, 'rows=' || n));
end $$;

select pg_temp.t('writer cannot load live programmes', 'authenticated', 'writer', $q$insert into student_tour_programs (website_id, slug, draft, content, is_visible) select website_id, slug || '-x', draft, content, true from student_tour_programs limit 2$q$, false);
select pg_temp.t('publisher loads several live programmes at once', 'authenticated', 'admin', $q$insert into student_tour_programs (website_id, slug, draft, content, is_visible, deleted_at) select website_id, slug || '-x', draft, content, true, now() from student_tour_programs limit 2$q$, true);
\set site '''00000000-0000-4000-8000-000000000003'''

select pg_temp.t('anon reads published columns', 'anon', null, 'select id, slug, content from student_tour_programs', true);
select pg_temp.t('anon cannot read the draft', 'anon', null, 'select draft from student_tour_programs', false);
select pg_temp.t('anon cannot read the client name', 'anon', null, 'select client_name from student_tour_programs', false);
select pg_temp.t('anon cannot insert', 'anon', null, $q$insert into student_tour_programs (website_id, slug, draft) values ('00000000-0000-4000-8000-000000000003', 'x', '{}')$q$, false);
select pg_temp.t('signed-in without a role reads nothing', 'authenticated', 'nobody', 'select id from student_tour_programs', false);

select pg_temp.t('writer adds a draft', 'authenticated', 'writer', $q$insert into student_tour_programs (website_id, slug, draft, client_name) values ('00000000-0000-4000-8000-000000000003', 'nhap-thu', '{"title":"a"}', 'Trường thật')$q$, true);
select pg_temp.t('anon does not see the draft row', 'anon', null, $q$select id from student_tour_programs where slug = 'nhap-thu'$q$, false);
select pg_temp.t('writer cannot add a live programme', 'authenticated', 'writer', $q$insert into student_tour_programs (website_id, slug, draft, content, is_visible) values ('00000000-0000-4000-8000-000000000003', 'len-thang', '{}', '{}', true)$q$, false);
select pg_temp.t('writer cannot publish', 'authenticated', 'writer', $q$update student_tour_programs set content = draft, is_visible = true where slug = 'nhap-thu'$q$, false);
select pg_temp.t('writer edits the draft of a live programme', 'authenticated', 'writer', $q$update student_tour_programs set draft = draft || '{"title":"b"}' where position = 1$q$, true);
insert into results select 'live content unchanged by that edit, version up', content->>'title' <> 'b' and draft_version = 2, draft_version::text from student_tour_programs where position = 1;
select pg_temp.t('writer cannot hide a live programme', 'authenticated', 'writer', 'update student_tour_programs set is_visible = false where position = 1', false);
select pg_temp.t('writer cannot delete a live programme', 'authenticated', 'writer', 'update student_tour_programs set deleted_at = now() where position = 1', false);
select pg_temp.t('nobody hard-deletes', 'authenticated', 'admin', 'delete from student_tour_programs where position = 1', false);
select pg_temp.t('publisher moves a live programme to the trash', 'authenticated', 'admin', 'update student_tour_programs set deleted_at = now(), is_visible = false where position = 2', true);
select pg_temp.t('anon no longer sees it', 'anon', null, 'select id from student_tour_programs where position = 2', false);
select pg_temp.t('writer restores it, still off the website', 'authenticated', 'writer', 'update student_tour_programs set deleted_at = null, is_visible = false where position = 2 and deleted_at is not null', true);
select pg_temp.t('trash list reads the title from the draft', 'authenticated', 'writer', $q$select 1 from student_tour_programs where position = 2 and draft->>'title' is not null$q$, true);
select pg_temp.t('stale version writes nothing', 'authenticated', 'writer', $q$update student_tour_programs set draft = '{}' where position = 1 and draft_version = 1$q$, false);
select pg_temp.t('publisher publishes', 'authenticated', 'admin', $q$update student_tour_programs set content = draft, is_visible = true where slug = 'nhap-thu'$q$, true);
insert into results select 'publish time and person recorded', published_at is not null and published_by = (select uid from who where who = 'admin'), '' from student_tour_programs where slug = 'nhap-thu';
select pg_temp.t('anon sees it now', 'anon', null, $q$select id from student_tour_programs where slug = 'nhap-thu'$q$, true);
select pg_temp.t('slug is unique', 'authenticated', 'admin', $q$insert into student_tour_programs (website_id, slug, draft) values ('00000000-0000-4000-8000-000000000003', 'nhap-thu', '{}')$q$, false);
select pg_temp.t('publisher deletes', 'authenticated', 'admin', $q$update student_tour_programs set deleted_at = now() where slug = 'nhap-thu'$q$, true);
select pg_temp.t('anon no longer sees it', 'anon', null, $q$select id from student_tour_programs where slug = 'nhap-thu'$q$, false);
select pg_temp.t('visible needs content', 'authenticated', 'admin', $q$insert into student_tour_programs (website_id, slug, draft, is_visible) values ('00000000-0000-4000-8000-000000000003', 'rong', '{}', true)$q$, false);

select case when ok then 'PASS' else 'FAIL' end as r, label, detail from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'student_tour_programs tests failed'; end if; end $$;
