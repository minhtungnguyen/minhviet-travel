-- 0035_group_tour_visa_forms_policies.sql
-- Grants for migrations/0053_group_tour_visa_forms.sql. The three columns
-- are customer-facing (thủ tục visa, ảnh mẫu hộ chiếu, form tải về), so anon
-- reads them on published tours (row filter = existing group_tours policies).
-- Staff read/write goes through the existing table grants + policies/0017.
-- No new permission: editing them is group_tour.manage like the rest of the tour.
--
-- Rollback:
--   revoke select (visa_info, passport_sample, download_forms) on group_tours from anon;

grant select (visa_info, passport_sample, download_forms) on group_tours to anon;

-- group_tour_download_forms_valid(jsonb) keeps its default EXECUTE grant:
-- the check constraint runs it as the writing role (staff), and it is a pure
-- function that reads no table.
