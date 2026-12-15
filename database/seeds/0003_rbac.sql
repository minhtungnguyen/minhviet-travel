-- 0003_rbac.sql
-- The fixed 8 roles (sprint-1-implementation-plan.md §1.2) and the full
-- Sprint 1 permission catalog (every key referenced anywhere in
-- database/policies/ and modules/*/application). Role -> permission
-- mappings below are a reasonable operational default, not a business
-- requirement handed down by any spec — revisit via
-- docs/playbooks/add-new-role.md once real usage shows a role needs more
-- or less than this.

insert into roles (key, name, description, is_system, status) values
  -- Tên tiếng Việt và 10 vai trò bổ sung: seeds/0031_travel_company_roles.sql.
  ('SUPER_ADMIN', 'Quản trị hệ thống', 'Toàn quyền kỹ thuật: định nghĩa vai trò, cấu hình tích hợp, khóa API. Tối đa 2 người, bắt buộc MFA.', true, 'ACTIVE'),
  ('ADMIN', 'Quản trị viên', 'Tạo tài khoản, gán vai trò có sẵn, cài đặt website và menu. Không sửa định nghĩa vai trò, không xem giá vốn.', true, 'ACTIVE'),
  ('MANAGER', 'Giám đốc điều hành', 'Điều phối kinh doanh, điều hành, marketing; duyệt báo giá và nội dung; xem báo cáo.', false, 'ACTIVE'),
  ('SALES', 'Nhân viên kinh doanh', 'Nhận lead, tư vấn, lập báo giá, chốt booking cho khách mình phụ trách.', false, 'ACTIVE'),
  ('BOOKING', 'Booker (đặt dịch vụ)', 'Đặt phòng, vé máy bay, vé tham quan, du thuyền cho booking được giao.', false, 'ACTIVE'),
  ('OPERATION', 'Điều hành tour', 'Lập lịch đoàn, đặt xe, hướng dẫn viên, nhà hàng; theo dõi đoàn được giao.', false, 'ACTIVE'),
  ('MARKETING', 'Marketing', 'Banner, ưu đãi, popup, SEO, soạn chiến dịch; chỉ xem số liệu lead tổng hợp.', false, 'ACTIVE'),
  ('VIEWER', 'Chỉ xem', 'Xem nội dung và báo cáo tổng hợp; không thấy dữ liệu cá nhân của khách.', false, 'ACTIVE')
on conflict (key) do update set name = excluded.name, description = excluded.description;

insert into permissions (key, module, action, description) values
  ('cms.page.read', 'cms', 'read', 'View CMS pages including drafts'),
  ('cms.page.create', 'cms', 'create', 'Create CMS pages'),
  ('cms.page.update', 'cms', 'update', 'Edit CMS pages, sections and blocks'),
  ('cms.page.delete', 'cms', 'delete', 'Soft-delete CMS pages'),
  ('cms.page.publish', 'cms', 'publish', 'Publish or schedule a CMS page version'),
  ('cms.navigation.update', 'cms', 'update', 'Edit navigation menus and items'),
  ('cms.faq.update', 'cms', 'update', 'Edit FAQ categories and entries'),
  ('cms.announcement.update', 'cms', 'update', 'Edit announcement bar content'),
  ('cms.template.manage', 'cms', 'manage', 'Manage CMS block definitions (the catalog of block types pages can use)'),
  ('media.asset.upload', 'media', 'upload', 'Upload and manage media assets'),
  ('media.asset.read', 'media', 'read', 'View the full media library, including private assets'),
  ('settings.website.read', 'settings', 'read', 'View website configuration'),
  ('settings.website.update', 'settings', 'update', 'Edit website configuration'),
  ('settings.organization.update', 'settings', 'update', 'Edit organization, office and department records'),
  ('settings.brand.update', 'settings', 'update', 'Edit brand records'),
  ('settings.definition.manage', 'settings', 'manage', 'Create/edit setting definitions'),
  ('master_data.manage', 'master_data', 'manage', 'Edit master data lookups (currencies, product types, ...)'),
  ('master_data.destination.update', 'master_data', 'update', 'Edit destinations and translations'),
  ('forms.definition.manage', 'forms', 'manage', 'Create/edit form catalog entries (forms table)'),
  ('forms.submission.read', 'forms', 'read', 'View and process form submissions'),
  ('seo.metadata.update', 'seo', 'update', 'Edit SEO metadata'),
  ('seo.redirect.update', 'seo', 'update', 'Manage redirect rules'),
  ('audit.read', 'audit', 'read', 'View audit logs and security events'),
  ('user.manage', 'user', 'manage', 'Manage user accounts, memberships and role assignments'),
  ('role.manage', 'role', 'manage', 'Manage roles and permission catalog')
on conflict (key) do update set description = excluded.description;

-- SUPER_ADMIN: every permission.
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p where r.key = 'SUPER_ADMIN'
on conflict do nothing;

-- ADMIN: every permission EXCEPT role.manage. Editing what a role can do
-- is SUPER_ADMIN-only (policies/0007_rbac_privilege_escalation_hardening.sql);
-- before 2026-11 ADMIN got every permission and was SUPER_ADMIN in all but name.
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'ADMIN' and p.key <> all(array[
  'role.manage',
  -- Sensitive keys from seeds/0031 stay off ADMIN even if this file re-runs later.
  'finance.cost.read', 'finance.cost.update', 'quote.discount.approve',
  'customer.export', 'campaign.send', 'integration.manage',
  -- Giá vốn tour ghép (seeds/0052): only SUPER_ADMIN, CEO, CHIEF_ACCOUNTANT, ACCOUNTANT.
  'group_tour.cost.read', 'group_tour.cost.update',
  -- AI Import R2 (seeds/0051): đăng ngay khi thiếu thông tin / tự duyệt file mình tải lên.
  'ai_import.accept_incomplete', 'ai_import.self_approve',
  -- Ngăn khóa nhà cung cấp (seeds/0054): giá TA, chính sách bán hàng, hợp đồng.
  'supplier.rates.read'
])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'MANAGER' and p.key = any(array[
  'cms.page.read', 'cms.page.create', 'cms.page.update', 'cms.page.publish',
  'cms.navigation.update', 'cms.faq.update', 'cms.announcement.update',
  'media.asset.upload', 'media.asset.read',
  'settings.website.read', 'master_data.manage', 'master_data.destination.update',
  'forms.definition.manage', 'forms.submission.read',
  'seo.metadata.update', 'seo.redirect.update', 'audit.read'
])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'SALES' and p.key = any(array['cms.page.read', 'forms.submission.read', 'settings.website.read'])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'BOOKING' and p.key = any(array['cms.page.read'])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'OPERATION' and p.key = any(array['cms.page.read', 'master_data.manage'])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'MARKETING' and p.key = any(array[
  'cms.page.read', 'cms.page.create', 'cms.page.update', 'cms.page.publish',
  'cms.navigation.update', 'cms.faq.update', 'cms.announcement.update',
  'media.asset.upload', 'media.asset.read',
  'seo.metadata.update', 'seo.redirect.update',
  'forms.definition.manage'
])
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'VIEWER' and p.key = any(array['cms.page.read', 'settings.website.read'])
on conflict do nothing;
