-- 0075_share_post_code.sql
-- Purpose (Mã bài và ghi nguồn khách, owner 29/12/2026):
--   1. share_kit_posts.post_code: mỗi bài mạng xã hội có một mã ngắn (HQ47) để
--      khách nhắn lại. Máy chủ tự cấp cho mọi đường tạo bài, không ai sửa được.
--      Mã không nằm trong caption nên không làm bài đã duyệt quay về chờ duyệt.
--   2. contact_click_events: lượt bấm Zalo, Gọi, Messenger, Chỉ đường ghi thêm
--      nguồn, chiến dịch và mã bài đã đưa khách tới web (như form_submissions).
--
-- Additive only. Cần 0027 và 0040. Không quyền mới, không seed: policies/0025 và
-- policy đọc của 0027 cấp theo bảng nên đã bao cột mới. Chạy lại an toàn.
--
-- Rollback:
--   drop trigger if exists share_kit_posts_assign_code on share_kit_posts;
--   drop function if exists share_kit_posts_assign_code();
--   drop function if exists new_share_post_code(uuid);
--   drop index if exists share_kit_posts_code_idx;
--   alter table share_kit_posts drop column if exists post_code;
--   alter table contact_click_events drop column if exists utm_source, drop column if exists utm_medium,
--     drop column if exists utm_campaign, drop column if exists utm_content;

alter table share_kit_posts add column if not exists post_code text
  check (post_code is null or post_code ~ '^[A-Z]{2}[0-9]{2,3}$');
create unique index if not exists share_kit_posts_code_idx on share_kit_posts(website_id, post_code);

alter table contact_click_events
  add column if not exists utm_source text check (char_length(utm_source) <= 200),
  add column if not exists utm_medium text check (char_length(utm_medium) <= 200),
  add column if not exists utm_campaign text check (char_length(utm_campaign) <= 200),
  add column if not exists utm_content text check (char_length(utm_content) <= 200);

-- Hai chữ + hai số, bỏ chữ và số dễ nhìn nhầm (0/O, 1/I, 8/B), bỏ các cặp chữ
-- khách hay viết sẵn trong chat: mã hãng bay, "km20", "xe45", "TE" (trẻ em)...
-- Hết chỗ thì thêm số thứ ba. Security definer để thấy mã của mọi bài.
create or replace function new_share_post_code(p_website uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  letters constant text := 'ACDEFGHKMNPQRTVXY';
  digits constant text := '2345679';
  code text;
begin
  for i in 1..500 loop
    code := substr(letters, 1 + floor(random() * 17)::int, 1) || substr(letters, 1 + floor(random() * 17)::int, 1);
    continue when code in ('VN', 'QH', 'AK', 'FD', 'TG', 'PG', 'MH', 'CX', 'CA', 'CZ', 'KE', 'NH', 'EK', 'QR', 'TK', 'HX',
      'KM', 'XE', 'TE', 'EM', 'KH', 'HN', 'HP', 'TP', 'NG', 'PH', 'PK', 'CN', 'MV', 'CT', 'TT', 'VE', 'GA', 'DE', 'FA');
    for j in 1..(case when i > 100 then 3 else 2 end) loop
      code := code || substr(digits, 1 + floor(random() * 7)::int, 1);
    end loop;
    if not exists (select 1 from public.share_kit_posts p where p.website_id = p_website and p.post_code = code) then
      return code;
    end if;
  end loop;
  raise exception 'Không cấp được mã bài';
end;
$$;
revoke execute on function new_share_post_code(uuid) from public, anon, authenticated;

create or replace function share_kit_posts_assign_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Mã đã in ra ngoài thì không đổi; giá trị người dùng gửi lên bị bỏ qua.
  if tg_op = 'UPDATE' and old.post_code is not null then
    new.post_code := old.post_code;
  else
    new.post_code := public.new_share_post_code(new.website_id);
  end if;
  return new;
end;
$$;
revoke execute on function share_kit_posts_assign_code() from public, anon, authenticated;

drop trigger if exists share_kit_posts_assign_code on share_kit_posts;
create trigger share_kit_posts_assign_code
  before insert or update on share_kit_posts
  for each row execute function share_kit_posts_assign_code();

-- Cấp mã cho bài đang có; tắt guard để giờ cập nhật và trạng thái giữ nguyên.
alter table share_kit_posts disable trigger share_kit_posts_guard;
update share_kit_posts set post_code = null where post_code is null;
alter table share_kit_posts enable trigger share_kit_posts_guard;
