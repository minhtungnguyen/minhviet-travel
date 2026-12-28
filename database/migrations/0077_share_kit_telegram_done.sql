-- 0077_share_kit_telegram_done.sql
-- Purpose (Tin nhắc đăng bài 08:00 trong Telegram, owner 29/12/2026):
--   1. share_kit_posts.offered_at / remind_on: bài đã được gửi vào Telegram lúc
--      nào, và ngày nhắc lại khi bấm "Để mai".
--   2. share_kit_mark_posted(): nút "Đã đăng" trong Telegram ghi nhận duyệt và
--      đăng thay đúng người đã kết nối. Hàm đặt auth.uid() là người đó rồi để
--      share_kit_posts_guard (0040) kiểm tra như khi họ bấm trong Admin, nên
--      không có quy tắc nào bị bỏ qua. Chỉ máy chủ (service_role) gọi được.
--      Xác thực 2 lớp (policies/0041): Telegram không gõ mã 6 số được, nên hàm
--      coi lần bấm là đã qua 2 lớp. Căn cứ: tài khoản Telegram chỉ được kết nối
--      từ phiên Admin đã qua 2 lớp, đường kết nối có mã niêm phong, và máy chủ
--      kiểm tra lại trước khi gọi. Nút duyệt bài viết đang dùng cùng mức tin cậy.
--
-- Additive only. Cần 0040, 0056, 0075. Không quyền mới, không seed. Chạy lại an toàn.
--
-- Rollback:
--   drop function if exists share_kit_mark_posted(uuid, uuid, text);
--   alter table share_kit_posts drop column if exists offered_at, drop column if exists remind_on;

alter table share_kit_posts
  add column if not exists offered_at timestamptz,
  add column if not exists remind_on date;

-- p_version = md5 của chữ, link và ảnh đã gửi: bài sửa sau khi gửi thì không ghi nhận.
create or replace function share_kit_mark_posted(p_post uuid, p_actor uuid, p_version text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  post public.share_kit_posts%rowtype;
  caller_sub text := coalesce(current_setting('request.jwt.claim.sub', true), '');
  caller_claims text := coalesce(current_setting('request.jwt.claims', true), '');
  outcome text;
begin
  -- Local to the transaction, given back at the end; an error rolls them back.
  perform set_config('request.jwt.claim.sub', p_actor::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', p_actor, 'role', 'authenticated', 'aal', 'aal2')::text, true);

  select * into post from public.share_kit_posts where id = p_post for update;
  if not found or post.website_id not in (select public.auth_user_website_ids()) then
    raise exception 'Không tìm thấy bài hoặc không có quyền với website này';
  end if;
  if not public.auth_has_permission('share_kit.create') or not public.auth_has_permission('share_kit.approve') then
    raise exception 'Bạn không có quyền duyệt và đăng bài chia sẻ';
  end if;

  if post.status = 'shared' then
    outcome := 'already';
  elsif post.status not in ('draft', 'pending', 'approved') then
    outcome := 'gone';
  elsif md5(post.caption || chr(10) || post.share_url || chr(10) || coalesce(post.image_url, '')) is distinct from p_version then
    outcome := 'changed';
  else
    if post.status = 'draft' then
      update public.share_kit_posts set status = 'pending' where id = p_post;
    end if;
    if post.status in ('draft', 'pending') then
      update public.share_kit_posts set status = 'approved' where id = p_post;
    end if;
    update public.share_kit_posts set status = 'shared' where id = p_post;
    outcome := 'ok';
  end if;

  perform set_config('request.jwt.claim.sub', caller_sub, true);
  perform set_config('request.jwt.claims', caller_claims, true);
  return outcome;
end;
$$;
revoke execute on function share_kit_mark_posted(uuid, uuid, text) from public, anon, authenticated;
grant execute on function share_kit_mark_posted(uuid, uuid, text) to service_role;
