-- 0040_share_kit.sql
-- Permissions for Admin → Chia sẻ MXH (Share Kit, marketing tháng 1).
-- Requires migrations/0040_share_kit.sql and policies/0025_share_kit_policies.sql.
-- Roles that do not exist yet (travel-company roles from seed 0031) are skipped.
-- Safe to re-run.

insert into permissions (key, module, action, description) values
  ('share_kit.create', 'share_kit', 'create', 'Soạn bài chia sẻ mạng xã hội (caption, link UTM, ảnh), gửi duyệt, đánh dấu đã đăng'),
  ('share_kit.approve', 'share_kit', 'approve', 'Duyệt hoặc trả lại bài chia sẻ mạng xã hội trước khi đăng')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CEO', 'MARKETING', 'CONTENT_EDITOR', 'CONTENT_WRITER', 'SALES', 'SALES_MANAGER', 'CUSTOMER_CARE')
  and p.key = 'share_kit.create'
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CEO', 'MARKETING', 'CONTENT_EDITOR')
  and p.key = 'share_kit.approve'
on conflict do nothing;
