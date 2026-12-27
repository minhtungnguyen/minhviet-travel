-- 0053_group_tour_sheet_review_policies.sql
-- Purpose: người có group_tour.cost.update được ghi cột kept (migrations/0073).
--   Dòng nào được sửa vẫn do policy "group_tour_sheet_links_update" của 0052 quyết định.
-- Rollback: xem migrations/0073.
grant update (kept) on group_tour_sheet_links to authenticated;
