-- 0074_ai_marketing_topic_news_age.sql
-- Purpose (Trợ lý truyền thông, owner 29/12/2026): mỗi chủ đề tự đặt "chỉ lấy tin
--   trong bao nhiêu ngày gần nhất". Mặc định 10 ngày; tin nóng 3 ngày.
--   Chủ dự án sửa trong Admin → AI Hub → Trợ lý truyền thông → Sửa chủ đề.
--
-- Additive only. Cần 0056. Quyền: policies/0037 (cấp theo bảng) đã bao cột mới.
-- Chạy lại an toàn: chỉ đặt mức 3 ngày ở lần thêm cột, không ghi đè số đã sửa tay.
--
-- Rollback:
--   alter table ai_marketing_topics drop column if exists news_max_age_days;
do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'ai_marketing_topics' and column_name = 'news_max_age_days'
  ) then
    alter table public.ai_marketing_topics
      add column news_max_age_days smallint not null default 10 check (news_max_age_days between 1 and 30);
    -- Tin nóng: hãng bay/khuyến mãi và tin Hải Phòng.
    update public.ai_marketing_topics set news_max_age_days = 3 where product_area in ('flight', 'hai_phong');
  end if;
end $$;
