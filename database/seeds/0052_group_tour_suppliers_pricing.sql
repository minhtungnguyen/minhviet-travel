-- 0052_group_tour_suppliers_pricing.sql
-- Permissions for migrations/0052_group_tour_suppliers_pricing.sql and
-- policies/0034_group_tour_suppliers_pricing_policies.sql.
--
-- Owner decisions 14/12/2026:
--   - Giá vốn tour ghép: quyền RIÊNG, chỉ Quản trị hệ thống, CEO, Kế toán
--     trưởng, Kế toán (không dùng finance.cost.read, vốn có 7 vai trò).
--   - Nhà cung cấp và mã tour nội bộ là bí mật thương mại: chỉ người làm
--     sản phẩm, điều hành, quản lý và kế toán thấy danh sách NCC.
-- Roles that do not exist yet are skipped. Safe to re-run.
-- Rollback:
--   delete from role_permissions where permission_id in (select id from permissions
--     where key in ('supplier.read', 'supplier.manage', 'group_tour.cost.read', 'group_tour.cost.update'));
--   delete from permissions where key in ('supplier.read', 'supplier.manage', 'group_tour.cost.read', 'group_tour.cost.update');

insert into permissions (key, module, action, description) values
  ('supplier.read', 'supplier', 'read', 'Xem danh sách nhà cung cấp (nội bộ), chọn nhà cung cấp cho tour'),
  ('supplier.manage', 'supplier', 'manage', 'Thêm, sửa, ngừng dùng nhà cung cấp và ký hiệu'),
  ('group_tour.cost.read', 'group_tour', 'cost_read', 'Xem giá vốn tour ghép'),
  ('group_tour.cost.update', 'group_tour', 'cost_update', 'Nhập, sửa giá vốn tour ghép')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  ('SUPER_ADMIN', array['supplier.read', 'supplier.manage', 'group_tour.cost.read', 'group_tour.cost.update']),
  ('CEO', array['supplier.read', 'supplier.manage', 'group_tour.cost.read', 'group_tour.cost.update']),
  ('CHIEF_ACCOUNTANT', array['supplier.read', 'group_tour.cost.read', 'group_tour.cost.update']),
  ('ACCOUNTANT', array['supplier.read', 'group_tour.cost.read', 'group_tour.cost.update']),
  ('PRODUCT', array['supplier.read', 'supplier.manage']),
  ('MANAGER', array['supplier.read']),
  ('OPS_MANAGER', array['supplier.read']),
  ('OPERATION', array['supplier.read'])
) as g(role_key, perm_keys)
join roles r on r.key = g.role_key
join permissions p on p.key = any(g.perm_keys)
on conflict do nothing;
