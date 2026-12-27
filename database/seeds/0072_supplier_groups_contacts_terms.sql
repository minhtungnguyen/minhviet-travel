-- 0072_supplier_groups_contacts_terms.sql
-- Data + permission for migrations/0065 and policies/0047.
-- Nhóm: danh sách chủ dự án chốt 27/12/2026 (thêm eSIM). Tỉnh thành: 34 đơn vị
-- từ 01/07/2025, `aliases` giữ tên tỉnh cũ và điểm du lịch quen gọi để tìm.
-- Safe to re-run: names staff edited in Admin are kept.
-- Rollback:
--   delete from role_permissions where permission_id in (select id from permissions where key = 'supplier.terms.read');
--   delete from permissions where key = 'supplier.terms.read';
--   (nhóm mất theo bảng; tỉnh mới thêm có thể để nguyên)

insert into supplier_categories (website_id, key, name, tier, sort_order)
select w.id, c.key, c.name, c.tier, c.sort_order
from websites w
cross join (values
  ('GROUP_TOUR', 'Tour ghép', 'TRAVEL', 10),
  ('LANDTOUR', 'Landtour', 'TRAVEL', 20),
  ('HOTEL', 'Khách sạn & Resort', 'TRAVEL', 30),
  ('CRUISE', 'Du thuyền', 'TRAVEL', 40),
  ('TRANSPORT', 'Vận chuyển', 'TRAVEL', 50),
  ('TICKET', 'Vé vui chơi', 'TRAVEL', 60),
  ('FLIGHT', 'Vé máy bay', 'TRAVEL', 70),
  ('VISA', 'Visa', 'TRAVEL', 80),
  ('INSURANCE', 'Bảo hiểm', 'TRAVEL', 90),
  ('ESIM', 'eSIM', 'TRAVEL', 100),
  ('RESTAURANT', 'Nhà hàng', 'TRAVEL', 110),
  ('GUIDE', 'Hướng dẫn viên', 'TRAVEL', 120),
  ('EVENT', 'Sự kiện', 'TRAVEL', 130),
  ('SOFTWARE', 'Phần mềm', 'COMPANY', 210),
  ('PRINT_GIFT', 'In ấn & quà tặng', 'COMPANY', 220),
  ('ADVERTISING', 'Quảng cáo', 'COMPANY', 230),
  ('OTHER', 'Khác', 'COMPANY', 240)
) as c(key, name, tier, sort_order)
on conflict do nothing;

insert into provinces (country_code, code, name, aliases, status) values
  ('VN', 'HN', 'Hà Nội', '{}', 'ACTIVE'),
  ('VN', 'HP', 'Hải Phòng', array['Hải Dương', 'Cát Bà', 'Đồ Sơn'], 'ACTIVE'),
  ('VN', 'HUE', 'Huế', array['Thừa Thiên Huế'], 'ACTIVE'),
  ('VN', 'DN', 'Đà Nẵng', array['Quảng Nam', 'Hội An'], 'ACTIVE'),
  ('VN', 'HCM', 'TP. Hồ Chí Minh', array['Sài Gòn', 'Bình Dương', 'Bà Rịa - Vũng Tàu', 'Vũng Tàu', 'Côn Đảo', 'Hồ Tràm'], 'ACTIVE'),
  ('VN', 'CTO', 'Cần Thơ', array['Sóc Trăng', 'Hậu Giang'], 'ACTIVE'),
  ('VN', 'QN', 'Quảng Ninh', array['Hạ Long', 'Móng Cái', 'Cô Tô', 'Vân Đồn'], 'ACTIVE'),
  ('VN', 'CBA', 'Cao Bằng', array['Bản Giốc'], 'ACTIVE'),
  ('VN', 'LSO', 'Lạng Sơn', array['Mẫu Sơn'], 'ACTIVE'),
  ('VN', 'LCH', 'Lai Châu', '{}', 'ACTIVE'),
  ('VN', 'DBI', 'Điện Biên', array['Điện Biên Phủ'], 'ACTIVE'),
  ('VN', 'SLA', 'Sơn La', array['Mộc Châu'], 'ACTIVE'),
  ('VN', 'LCA', 'Lào Cai', array['Yên Bái', 'Sa Pa', 'Sapa', 'Mù Cang Chải'], 'ACTIVE'),
  ('VN', 'TQU', 'Tuyên Quang', array['Hà Giang', 'Đồng Văn'], 'ACTIVE'),
  ('VN', 'TNG', 'Thái Nguyên', array['Bắc Kạn', 'Ba Bể'], 'ACTIVE'),
  ('VN', 'PTH', 'Phú Thọ', array['Vĩnh Phúc', 'Hòa Bình', 'Tam Đảo', 'Mai Châu'], 'ACTIVE'),
  ('VN', 'BNI', 'Bắc Ninh', array['Bắc Giang'], 'ACTIVE'),
  ('VN', 'HYE', 'Hưng Yên', array['Thái Bình'], 'ACTIVE'),
  ('VN', 'NBI', 'Ninh Bình', array['Hà Nam', 'Nam Định', 'Tràng An', 'Bái Đính'], 'ACTIVE'),
  ('VN', 'THO', 'Thanh Hóa', array['Sầm Sơn', 'Pù Luông'], 'ACTIVE'),
  ('VN', 'NAN', 'Nghệ An', array['Vinh', 'Cửa Lò'], 'ACTIVE'),
  ('VN', 'HTI', 'Hà Tĩnh', array['Thiên Cầm'], 'ACTIVE'),
  ('VN', 'QTR', 'Quảng Trị', array['Quảng Bình', 'Đồng Hới', 'Phong Nha'], 'ACTIVE'),
  ('VN', 'QNG', 'Quảng Ngãi', array['Kon Tum', 'Lý Sơn', 'Măng Đen'], 'ACTIVE'),
  ('VN', 'GLA', 'Gia Lai', array['Bình Định', 'Quy Nhơn', 'Pleiku'], 'ACTIVE'),
  ('VN', 'DLA', 'Đắk Lắk', array['Phú Yên', 'Tuy Hòa', 'Buôn Ma Thuột'], 'ACTIVE'),
  ('VN', 'KH', 'Khánh Hòa', array['Ninh Thuận', 'Nha Trang', 'Cam Ranh', 'Phan Rang'], 'ACTIVE'),
  ('VN', 'LDO', 'Lâm Đồng', array['Đắk Nông', 'Bình Thuận', 'Đà Lạt', 'Phan Thiết', 'Mũi Né', 'Phú Quý'], 'ACTIVE'),
  ('VN', 'DNA', 'Đồng Nai', array['Bình Phước'], 'ACTIVE'),
  ('VN', 'TNI', 'Tây Ninh', array['Long An'], 'ACTIVE'),
  ('VN', 'DTH', 'Đồng Tháp', array['Tiền Giang'], 'ACTIVE'),
  ('VN', 'VLO', 'Vĩnh Long', array['Bến Tre', 'Trà Vinh'], 'ACTIVE'),
  ('VN', 'AGI', 'An Giang', array['Kiên Giang', 'Phú Quốc', 'Châu Đốc', 'Rạch Giá'], 'ACTIVE'),
  ('VN', 'CMA', 'Cà Mau', array['Bạc Liêu'], 'ACTIVE')
on conflict (country_code, code) do update set aliases = excluded.aliases
where provinces.aliases = '{}';

insert into permissions (key, module, action, description) values
  ('supplier.terms.read', 'supplier', 'terms_read', 'Xem điều kiện đặt cọc, hoàn hủy, xác nhận chỗ của nhà cung cấp')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r
join permissions p on p.key = 'supplier.terms.read'
where r.key in ('SUPER_ADMIN', 'CEO', 'MANAGER', 'ADMIN', 'PRODUCT', 'BOOKING', 'OPS_MANAGER', 'OPERATION',
                'CHIEF_ACCOUNTANT', 'ACCOUNTANT', 'SALES_MANAGER')
on conflict do nothing;
