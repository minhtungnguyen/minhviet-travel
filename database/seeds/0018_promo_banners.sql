-- 0018_promo_banners.sql
-- Permissions for Admin → Banner quảng cáo.
-- Requires migrations/0026_promo_banners.sql and policies/0015_promo_banners_policies.sql.
-- Seeds no banners: every placement stays empty (renders nothing) until
-- staff add a banner in Admin. Safe to re-run.

insert into permissions (key, module, action, description) values
  ('cms.banner.read', 'cms', 'read', 'Xem banner quảng cáo và số lượt xem, lượt nhấp'),
  ('cms.banner.manage', 'cms', 'manage', 'Tạo, sửa, bật/tắt và xóa banner quảng cáo')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'MARKETING')
  and p.key in ('cms.banner.read', 'cms.banner.manage')
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SALES', 'OPERATION', 'BOOKING', 'VIEWER') and p.key = 'cms.banner.read'
on conflict do nothing;
