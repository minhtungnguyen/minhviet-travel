-- 0022_company_milestones_settings.sql
-- Purpose (homepage brief, item 02 "Chuẩn hóa thông tin doanh nghiệp"):
-- the confirmed company milestones and the public company-profile PDF
-- become Admin → Cài đặt → Công ty fields, read by lib/site-info
-- (SITE_INFO_KEYS) for the homepage, Giới thiệu, footer and JSON-LD.
-- Apply after 0016 and 0019. No schema change (data only).
--
-- Safe to re-run:
-- * definitions: new keys inserted; existing keys only get label/visibility refreshed.
-- * values: inserted only where none exists, never overwriting what was saved in Admin.
-- * organizations.legal_name: only replaced while it still holds the old
--   seed value from 0002 ("Công ty Cổ phần Du lịch Minh Việt").
--
-- Milestones confirmed by Minh Việt (brief item 02): company founded
-- 18/11/2013; brand Minh Việt Travel since 2022; domestic tour-operator
-- licence issued 08/07/2022. The profile PDF is the full printed profile
-- shipped in public/ (Minh Việt's decision); Admin can upload a new one.
-- Empty = no download button anywhere.

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility) values
  ('company.founded_date', 'company', 'STRING', '""'::jsonb, 'Ngày thành lập công ty, dạng ngày/tháng/năm. Ví dụ: 18/11/2013', false, 'PUBLIC'),
  ('company.brand_since_year', 'company', 'STRING', '""'::jsonb, 'Năm hình thành thương hiệu Minh Việt Travel. Ví dụ: 2022 (web chỉ ghi mốc năm, không ghi số năm hoạt động).', false, 'PUBLIC'),
  ('company.travel_license_date', 'company', 'STRING', '""'::jsonb, 'Ngày cấp Giấy phép kinh doanh dịch vụ lữ hành nội địa (trang Giới thiệu). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.capability_profile_url', 'company', 'STRING', '""'::jsonb, 'File PDF hồ sơ năng lực (nút "Tải hồ sơ năng lực" ở trang Hồ sơ năng lực). Bấm "Tải PDF lên" để thay file, hoặc dán link https kết thúc bằng .pdf (không nhận Google Drive/ổ đĩa cá nhân). Để trống để ẩn nút.', false, 'PUBLIC'),
  ('company.capability_profile_label', 'company', 'STRING', '""'::jsonb, 'Chữ trên nút tải hồ sơ năng lực. Ví dụ: Tải hồ sơ năng lực', false, 'PUBLIC')
on conflict (key) do update set description = excluded.description, visibility = excluded.visibility;

-- Year counts are no longer shown anywhere on the site (milestones instead).
update setting_definitions
set description = 'Không còn hiển thị trên web (thay bằng "Ngày thành lập công ty"). Giữ lại để tham khảo.'
where key = 'stats.group_years';
update setting_definitions
set description = 'Không còn hiển thị trên web: không ghi số năm của thương hiệu (thay bằng "Năm hình thành thương hiệu").'
where key = 'stats.brand_years';

insert into setting_values (setting_definition_id, scope_level, scope_resource_id, value)
select sd.id, 'ORGANIZATION', '00000000-0000-4000-8000-000000000001', v.value
from setting_definitions sd
join (values
  ('company.founded_date', '"18/11/2013"'::jsonb),
  ('company.brand_since_year', '"2022"'::jsonb),
  ('company.travel_license_date', '"08/07/2022"'::jsonb),
  ('company.capability_profile_url', '"/ho-so-nang-luc/ho-so-nang-luc-minh-viet-travel.pdf"'::jsonb),
  ('company.capability_profile_label', '"Tải hồ sơ năng lực"'::jsonb)
) as v(key, value) on v.key = sd.key
on conflict (setting_definition_id, scope_level, scope_resource_id) do nothing;

-- The organization row (Admin, invoices) still had an older, shorter name.
update organizations
set legal_name = 'Công ty Cổ phần Thương mại và Dịch vụ Du lịch Minh Việt'
where id = '00000000-0000-4000-8000-000000000001'
  and legal_name = 'Công ty Cổ phần Du lịch Minh Việt';
