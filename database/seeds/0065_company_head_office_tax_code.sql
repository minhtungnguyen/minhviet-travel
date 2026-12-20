-- 0065_company_head_office_tax_code.sql
-- Purpose: thêm 2 ô vào Admin → Cài đặt → Công ty để web ghi đúng Giấy chứng
-- nhận đăng ký doanh nghiệp (đăng ký thay đổi lần 4, ngày 22/09/2026):
--   company.head_office_address = trụ sở chính (chân trang, trang Liên hệ)
--   company.tax_code            = mã số thuế / mã số doanh nghiệp (chân trang,
--                                  trang Liên hệ, dữ liệu SEO taxID)
-- Đọc bởi lib/site-info (SITE_INFO_KEYS). Không đổi cấu trúc bảng (chỉ dữ liệu).
--
-- Chạy lại nhiều lần vẫn an toàn:
-- * định nghĩa: thêm mới; ô đã có chỉ được cập nhật mô tả và quyền xem.
-- * giá trị: chỉ thêm khi chưa có, không ghi đè thứ đã lưu trong Admin.
--
-- Chưa chạy trên production: cần chủ dự án duyệt riêng. Trước khi chạy, web
-- vẫn hiện đúng 2 thông tin này (giá trị dự phòng trong code), chỉ là chưa
-- sửa được trong Admin.
-- Hoàn tác:
--   delete from setting_values where setting_definition_id in (select id from setting_definitions where key in ('company.head_office_address','company.tax_code'));
--   delete from setting_definitions where key in ('company.head_office_address','company.tax_code');
begin;

insert into setting_definitions (key, namespace, value_type, default_value, description, is_secret, visibility) values
  ('company.head_office_address', 'company', 'STRING', '""'::jsonb, 'Địa chỉ trụ sở chính, ghi đúng như Giấy chứng nhận đăng ký doanh nghiệp (chân trang, trang Liên hệ). Để trống để ẩn.', false, 'PUBLIC'),
  ('company.tax_code', 'company', 'STRING', '""'::jsonb, 'Mã số thuế (mã số doanh nghiệp), 10 chữ số (chân trang, trang Liên hệ, dữ liệu SEO). Để trống để ẩn.', false, 'PUBLIC')
on conflict (key) do update set description = excluded.description, visibility = excluded.visibility;

insert into setting_values (setting_definition_id, scope_level, scope_resource_id, value)
select sd.id, 'ORGANIZATION', '00000000-0000-4000-8000-000000000001', v.value
from setting_definitions sd
join (values
  ('company.head_office_address', '"Số 3/39 Mỹ Thịnh, Phường Kiến An, Thành phố Hải Phòng"'::jsonb),
  ('company.tax_code', '"0201320592"'::jsonb)
) as v(key, value) on v.key = sd.key
on conflict (setting_definition_id, scope_level, scope_resource_id) do nothing;

commit;

-- Kiểm tra (phải ra 2 dòng, visibility PUBLIC, có giá trị):
-- select d.key, d.visibility, v.value from setting_definitions d
--   left join setting_values v on v.setting_definition_id = d.id
--  where d.key in ('company.head_office_address','company.tax_code');
