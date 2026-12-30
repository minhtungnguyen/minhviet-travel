-- 0083_group_tour_sheet_link_rows.sql
-- Purpose (một tour theo nhiều dòng trong bảng nhà cung cấp, owner 31/12/2026):
--   also: các dòng khác cùng bảng mà tour cũng theo, ví dụ cùng một chương trình
--   nhưng mỗi ngày khởi hành nhà cung cấp ghi một dòng:
--   [{"key": "...", "tab": "...", "name": "..."}]. Dòng chính vẫn ở program_key.
--   Cùng price_sheet_id nên trigger group_tour_sheet_links_guard (policies/0052)
--   vẫn bảo đảm đúng nhà cung cấp.
--
-- Additive only. Cần 0072. Quyền ghi cột trong policies/0057.
--
-- Rollback:
--   alter table group_tour_sheet_links drop column if exists also;
alter table group_tour_sheet_links add column if not exists also jsonb not null default '[]'::jsonb
  check (jsonb_typeof(also) = 'array' and length(also::text) <= 30000);
