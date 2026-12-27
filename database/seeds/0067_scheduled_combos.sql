-- 0067_scheduled_combos.sql
-- Permissions for migrations/0057_scheduled_combos.sql + policies/0038, and the
-- first two combos as DRAFT (no dates, no prices: staff load the supplier's
-- Excel file in Admin → Combo du lịch, check it, then publish).
-- Never overwrites a combo staff already edited. Safe to re-run.
-- Roles that do not exist are skipped.
--
-- Rollback:
--   delete from combos where id in ('c5700000-0000-4000-8000-000000000001', 'c5700000-0000-4000-8000-000000000002');
--   delete from role_permissions where permission_id in (select id from permissions where key in ('combo.read', 'combo.manage', 'combo.publish'));
--   delete from permissions where key in ('combo.read', 'combo.manage', 'combo.publish');

insert into permissions (key, module, action, description) values
  ('combo.read', 'combo', 'read', 'Xem combo du lịch (cả nháp), số chỗ còn và lịch sử nhập'),
  ('combo.manage', 'combo', 'manage', 'Thêm, sửa combo nháp; tải file nhà cung cấp lên để so sánh'),
  ('combo.publish', 'combo', 'publish', 'Đăng combo; duyệt giá và lịch của combo đang hiển thị')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('SUPER_ADMIN', array['combo.read', 'combo.manage', 'combo.publish']),
  ('ADMIN', array['combo.read', 'combo.manage', 'combo.publish']),
  ('CEO', array['combo.read', 'combo.manage', 'combo.publish']),
  ('MANAGER', array['combo.read', 'combo.manage', 'combo.publish']),
  ('PRODUCT', array['combo.read', 'combo.manage', 'combo.publish']),
  ('OPS_MANAGER', array['combo.read', 'combo.manage']),
  ('OPERATION', array['combo.read', 'combo.manage']),
  ('BOOKING', array['combo.read', 'combo.manage']),
  ('MARKETING', array['combo.read', 'combo.manage']),
  ('SALES_MANAGER', array['combo.read']),
  ('SALES', array['combo.read'])
) as g(role_key, perm_keys)
join roles r on r.key = g.role_key
join permissions p on p.key = any(g.perm_keys)
on conflict do nothing;

insert into combos (
  id, website_id, slug, name, summary, departure_city, destination, components, carrier, price_classes, age_bands,
  highlights, includes, excludes, notes, cancellation_policy, gallery, source_match, internal_note, is_featured, position, status
)
select v.id::uuid, w.id, v.slug, v.name, v.summary, v.city, 'Phú Quốc', array['FLIGHT', 'HOTEL'], 'Sun PhuQuoc Airways',
  v.classes::jsonb,
  '[{"key":"adult","label":"Người lớn (từ 12 tuổi)","minAge":12,"maxAge":120},{"key":"child","label":"Trẻ em 6 – 11 tuổi","minAge":6,"maxAge":11},{"key":"small","label":"Trẻ em 2 – 5 tuổi","minAge":2,"maxAge":5}]'::jsonb,
  v.highlights::jsonb,
  '["Vé máy bay khứ hồi Sun PhuQuoc Airways","Khách sạn theo hạng đã chọn, 2 người lớn mỗi phòng","Ăn sáng tại khách sạn (trừ Oceanis và Villa Meyhomes)","Hành lý theo quy định của hãng hàng không"]'::jsonb,
  '["Xe đón, tiễn sân bay","Bữa trưa, bữa tối và chi phí cá nhân","Vé tham quan, vui chơi","Phụ thu phòng đơn khi đi lẻ"]'::jsonb,
  '["Giờ nhận phòng sau 14:00, trả phòng trước 12:00","Mỗi phòng tối đa 4 người, không quá 3 người lớn","Giờ bay có thể thay đổi theo thông báo của hãng"]'::jsonb,
  '["Vé và phòng không đổi ngày, không hoàn hủy sau khi xác nhận","Được đổi tên miễn phí 1 lần, báo trước giờ bay ít nhất 48 giờ trong giờ làm việc","Nhóm dưới 10 khách thanh toán đủ khi xác nhận chỗ"]'::jsonb,
  case v.position
    when 1 then '[{"src":"/images/tour-ghep/phu-quoc/03.webp","alt":"Bến tàu và nước biển xanh ở Phú Quốc nhìn từ trên cao"},{"src":"/images/combo/phu-quoc-sunset.jpg","alt":"Hoàng hôn trên biển Phú Quốc"}]'::jsonb
    else '[{"src":"/images/tour-ghep/phu-quoc/01.webp","alt":"Vịnh nước xanh và thuyền ở Phú Quốc"},{"src":"/images/combo/phu-quoc-sunset.jpg","alt":"Hoàng hôn trên biển Phú Quốc"}]'::jsonb
  end,
  v.source_match,
  'Điều kiện hủy, đổi, thanh toán lấy từ tab "ĐK PQuốc" của file nhà cung cấp (22/12/2026). Kiểm tra lại trước khi đăng. Chưa có: giá bé dưới 2 tuổi, mức phụ thu phòng đơn.',
  true, v.position, 'DRAFT'
from (values
  ('c5700000-0000-4000-8000-000000000001', 'hai-phong-phu-quoc-sun-phuquoc-airways', 'Hải Phòng – Phú Quốc, bay thẳng Sun PhuQuoc Airways',
   'Vé máy bay khứ hồi và khách sạn tại Phú Quốc, bay thẳng từ Cát Bi.', 'Hải Phòng', 'HPH PQC HPH', 1,
   '["Bay thẳng từ sân bay Cát Bi","Chọn được hạng khách sạn","Có giá riêng cho trẻ em"]',
   '[{"key":"h3","label":"Khách sạn 3 sao","detail":"Praha, Homestead hoặc tương đương. Oceanis (Bãi Khem) không gồm ăn sáng.","match":["3*"]},{"key":"h4","label":"Khách sạn 4 sao","detail":"Mường Thanh, Hòa Bình hoặc tương đương.","match":["4*"]},{"key":"villa","label":"Villa Meyhomes","detail":"Một giá từ 6 tuổi trở lên, không gồm ăn sáng.","match":["villa","meyhomes"]}]'),
  ('c5700000-0000-4000-8000-000000000002', 'ha-noi-phu-quoc-sun-phuquoc-airways', 'Hà Nội – Phú Quốc, bay thẳng Sun PhuQuoc Airways',
   'Vé máy bay khứ hồi và khách sạn tại Phú Quốc, mỗi ngày có nhiều giờ bay để chọn.', 'Hà Nội', 'HAN PQC HAN', 2,
   '["Mỗi ngày nhiều giờ bay từ Nội Bài","Chọn được hạng khách sạn","Có giá riêng cho trẻ em"]',
   '[{"key":"h3","label":"Khách sạn 3 sao","detail":"Praha, Homestead, Maison, Luxor hoặc tương đương. Oceanis (Bãi Khem) không gồm ăn sáng.","match":["3*"]},{"key":"h4","label":"Khách sạn 4 sao","detail":"Mường Thanh, Hòa Bình hoặc tương đương.","match":["4*"]},{"key":"villa","label":"Villa Meyhomes","detail":"Một giá từ 6 tuổi trở lên, không gồm ăn sáng.","match":["villa","meyhomes"]}]')
) as v(id, slug, name, summary, city, source_match, position, highlights, classes)
join websites w on w.id = '00000000-0000-4000-8000-000000000003'
on conflict do nothing;
