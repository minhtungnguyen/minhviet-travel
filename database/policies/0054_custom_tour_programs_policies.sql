-- 0054_custom_tour_programs_policies.sql
-- Purpose: RLS for database/migrations/0078_custom_tour_programs.sql.
-- No new permission: the programmes were a CMS page, so the same rights apply.
--   cms.page.read      xem danh sách, bản nháp, tên khách nội bộ
--   cms.page.update    thêm, sửa bản nháp, đổi thứ tự, ghim, xóa chương trình chưa đăng
--   cms.page.publish   đăng, ẩn, hiện, xóa chương trình đang trên web
--
-- Public (anon): visible, published programmes, and only the columns granted
-- below. Never draft or client_name.
--
-- Rollback:
--   drop trigger if exists custom_tour_programs_guard on custom_tour_programs;
--   drop function if exists custom_tour_programs_guard();
--   drop policy if exists "custom_tour_programs_public_read" on custom_tour_programs;
--   drop policy if exists "custom_tour_programs_staff_read" on custom_tour_programs;
--   drop policy if exists "custom_tour_programs_insert" on custom_tour_programs;
--   drop policy if exists "custom_tour_programs_update" on custom_tour_programs;

alter table custom_tour_programs enable row level security;
revoke all on custom_tour_programs from anon;
revoke delete, truncate, references, trigger on custom_tour_programs from authenticated;
grant select (id, website_id, slug, position, is_visible, is_featured, content, published_at, deleted_at)
  on custom_tour_programs to anon;
grant select, insert, update on custom_tour_programs to authenticated;

drop policy if exists "custom_tour_programs_public_read" on custom_tour_programs;
create policy "custom_tour_programs_public_read" on custom_tour_programs
  for select to anon using (is_visible and content is not null and deleted_at is null);

drop policy if exists "custom_tour_programs_staff_read" on custom_tour_programs;
create policy "custom_tour_programs_staff_read" on custom_tour_programs
  for select to authenticated
  using ((select auth_has_permission('cms.page.read')) and website_id in (select auth_user_website_ids()));

drop policy if exists "custom_tour_programs_insert" on custom_tour_programs;
create policy "custom_tour_programs_insert" on custom_tour_programs
  for insert to authenticated
  with check ((select auth_has_permission('cms.page.update')) and website_id in (select auth_user_website_ids()));

drop policy if exists "custom_tour_programs_update" on custom_tour_programs;
create policy "custom_tour_programs_update" on custom_tour_programs
  for update to authenticated
  using ((select auth_has_permission('cms.page.update') or auth_has_permission('cms.page.publish')) and website_id in (select auth_user_website_ids()))
  with check ((select auth_has_permission('cms.page.update') or auth_has_permission('cms.page.publish')) and website_id in (select auth_user_website_ids()));

-- What visitors see changes only with the publish right.
create or replace function custom_tour_programs_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null or auth_has_permission('cms.page.publish') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.content is not null or new.is_visible then
      raise exception 'Bạn chưa có quyền đăng chương trình lên web' using errcode = '42501';
    end if;
    return new;
  end if;
  if new.content is distinct from old.content or new.is_visible is distinct from old.is_visible
     or (old.is_visible and (new.deleted_at is distinct from old.deleted_at or new.slug is distinct from old.slug
                             or new.website_id is distinct from old.website_id)) then
    raise exception 'Bạn chưa có quyền đổi chương trình đang trên web' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function custom_tour_programs_guard() from public, anon, authenticated;

drop trigger if exists custom_tour_programs_guard on custom_tour_programs;
create trigger custom_tour_programs_guard before insert or update on custom_tour_programs
  for each row execute function custom_tour_programs_guard();
