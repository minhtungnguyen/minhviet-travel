-- 0054_supplier_documents_hotel_spec.sql
-- Permissions + starting data for migrations/0054_supplier_documents_hotel_spec.sql
-- and policies/0036_supplier_documents_hotel_spec_policies.sql.
--
-- Owner decisions 15/12/2026:
--   - Giá TA, chính sách bán hàng, hợp đồng (supplier.rates.read): SUPER_ADMIN,
--     CEO, MANAGER, PRODUCT, SALES_MANAGER, BOOKING, CHIEF_ACCOUNTANT,
--     ACCOUNTANT. Nhân viên SALES chưa xem (phân cấp sau). ADMIN không có.
--   - Hạng sao: tài liệu khách sạn ghi sao thì hiện (star_basis = SUPPLIER).
-- Roles that do not exist yet are skipped. Safe to re-run.
-- Rollback:
--   delete from role_permissions where permission_id in (select id from permissions
--     where key in ('supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage'));
--   delete from permissions where key in ('supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage');
--   (data updates below only fill empty fields; nothing to undo)

insert into permissions (key, module, action, description) values
  ('supplier.docs.read', 'supplier', 'docs_read', 'Xem hồ sơ chung của nhà cung cấp: link Drive ảnh, khuyến mại, tài liệu giới thiệu'),
  ('supplier.rates.read', 'supplier', 'rates_read', 'Mở ngăn khóa của nhà cung cấp: bảng giá TA, chính sách bán hàng, hợp đồng'),
  ('supplier.docs.manage', 'supplier', 'docs_manage', 'Thêm, sửa, lưu trữ tài liệu và khuyến mại của nhà cung cấp')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('SUPER_ADMIN', array['supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage']),
  ('CEO', array['supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage']),
  ('PRODUCT', array['supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage']),
  ('SALES_MANAGER', array['supplier.docs.read', 'supplier.rates.read', 'supplier.docs.manage']),
  ('MANAGER', array['supplier.docs.read', 'supplier.rates.read']),
  ('BOOKING', array['supplier.docs.read', 'supplier.rates.read']),
  ('CHIEF_ACCOUNTANT', array['supplier.docs.read', 'supplier.rates.read']),
  ('ACCOUNTANT', array['supplier.docs.read', 'supplier.rates.read']),
  ('ADMIN', array['supplier.docs.read', 'supplier.docs.manage']),
  ('SALES', array['supplier.docs.read']),
  ('CUSTOMER_CARE', array['supplier.docs.read']),
  ('MARKETING', array['supplier.docs.read']),
  ('CONTENT_EDITOR', array['supplier.docs.read']),
  ('OPS_MANAGER', array['supplier.docs.read']),
  ('OPERATION', array['supplier.docs.read'])
) as g(role_key, perm_keys)
join roles r on r.key = g.role_key
join permissions p on p.key = any(g.perm_keys)
on conflict do nothing;

-- Self-healing: ADMIN never holds the locked drawer, even if an older "ADMIN gets
-- everything" seed re-ran before this one. Only ADMIN is cleaned, so a later grant to
-- another role (owner: nhân viên SALES "phân cấp sau") survives a re-run.
delete from role_permissions rp
using roles r, permissions p
where rp.role_id = r.id and rp.permission_id = p.id
  and p.key = 'supplier.rates.read'
  and r.key = 'ADMIN';

-- Starting data (fills empty fields only) --------------------------------------
-- DSV: tên ngắn chuẩn hóa (production 15/12 had it empty), mảng tour ghép.
update suppliers set short_name = 'Di Sản Việt' where code = 'DSV' and short_name is null;
update suppliers set service_types = array['GROUP_TOUR'] where code = 'DSV' and service_types = '{}';

-- Khách sạn hiện có: đều là resort. Hai nơi đã đăng ghi "Resort 5 sao" theo tài
-- liệu khách sạn; nơi "Chưa xác minh" không hiện sao.
update showroom_items set property_type = 'RESORT'
where kind = 'HOTEL' and property_type is null and class_label ilike 'resort%';
-- "Chưa xác minh" first, so such a label never gets public stars.
update showroom_items set property_type = coalesce(property_type, 'RESORT'), star_basis = 'UNVERIFIED'
where kind = 'HOTEL' and star_basis is null and class_label ilike '%chưa xác minh%';
update showroom_items set star_rating = 5, star_basis = 'SUPPLIER'
where kind = 'HOTEL' and star_basis is null and class_label ~* '5 sao' and class_label !~* 'chưa xác minh';
