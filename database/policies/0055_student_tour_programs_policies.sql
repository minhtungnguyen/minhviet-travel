-- 0055_student_tour_programs_policies.sql
-- Purpose: RLS for database/migrations/0080_student_tour_programs.sql.
-- No new permission: the same rights as Tour thiết kế riêng (policies/0054).
--   cms.page.read      xem danh sách, bản nháp, tên trường nội bộ
--   cms.page.update    thêm, sửa bản nháp, đổi thứ tự, xóa chương trình chưa đăng
--   cms.page.publish   đăng, ẩn, hiện, xóa chương trình đang trên web
--
-- Public (anon): visible, published programmes, and only the columns granted
-- below. Never draft or client_name. The guard function of 0054 is used again.
--
-- Rollback:
--   drop trigger if exists student_tour_programs_guard on student_tour_programs;
--   drop policy if exists "student_tour_programs_public_read" on student_tour_programs;
--   drop policy if exists "student_tour_programs_staff_read" on student_tour_programs;
--   drop policy if exists "student_tour_programs_insert" on student_tour_programs;
--   drop policy if exists "student_tour_programs_update" on student_tour_programs;

alter table student_tour_programs enable row level security;
revoke all on student_tour_programs from anon;
revoke delete, truncate, references, trigger on student_tour_programs from authenticated;
grant select (id, website_id, slug, position, is_visible, is_featured, content, published_at, deleted_at)
  on student_tour_programs to anon;
grant select, insert, update on student_tour_programs to authenticated;

drop policy if exists "student_tour_programs_public_read" on student_tour_programs;
create policy "student_tour_programs_public_read" on student_tour_programs
  for select to anon using (is_visible and content is not null and deleted_at is null);

drop policy if exists "student_tour_programs_staff_read" on student_tour_programs;
create policy "student_tour_programs_staff_read" on student_tour_programs
  for select to authenticated
  using ((select auth_has_permission('cms.page.read')) and website_id in (select auth_user_website_ids()));

drop policy if exists "student_tour_programs_insert" on student_tour_programs;
create policy "student_tour_programs_insert" on student_tour_programs
  for insert to authenticated
  with check ((select auth_has_permission('cms.page.update')) and website_id in (select auth_user_website_ids()));

drop policy if exists "student_tour_programs_update" on student_tour_programs;
create policy "student_tour_programs_update" on student_tour_programs
  for update to authenticated
  using ((select auth_has_permission('cms.page.update') or auth_has_permission('cms.page.publish')) and website_id in (select auth_user_website_ids()))
  with check ((select auth_has_permission('cms.page.update') or auth_has_permission('cms.page.publish')) and website_id in (select auth_user_website_ids()));

drop trigger if exists student_tour_programs_guard on student_tour_programs;
create trigger student_tour_programs_guard before insert or update on student_tour_programs
  for each row execute function custom_tour_programs_guard();
