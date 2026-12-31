-- 0057_group_tour_sheet_link_rows_policies.sql
-- Purpose: người có group_tour.cost.update được ghi cột also (migrations/0083).
--   Dòng nào được ghi vẫn do các policy của 0052 quyết định.
-- Rollback: xem migrations/0083.
grant insert (also), update (also) on group_tour_sheet_links to authenticated;
