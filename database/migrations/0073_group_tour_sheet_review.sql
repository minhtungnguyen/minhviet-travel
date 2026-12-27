-- 0073_group_tour_sheet_review.sql
-- Purpose (Duyệt ngày mới, giá mới từ bảng nhà cung cấp, owner 28/12/2026):
--   kept: những ngày người duyệt chọn "Giữ như web", kèm giá trong bảng lúc đó
--   ({"2027-02-06": 32900000, "2027-02-09": "GONE"}). Bảng đổi giá khác thì hỏi lại.
-- Ngày và giá đã duyệt ghi vào group_tour_departures như khi sửa tour bằng tay.
--
-- Additive only. Cần 0072. Quyền ghi cột trong policies/0053.
--
-- Rollback:
--   alter table group_tour_sheet_links drop column if exists kept;
alter table group_tour_sheet_links add column if not exists kept jsonb not null default '{}'::jsonb
  check (jsonb_typeof(kept) = 'object' and length(kept::text) <= 20000);
