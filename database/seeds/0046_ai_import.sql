-- 0046_ai_import.sql
-- Permissions for Admin → Nhập bằng AI (AI Import, tour ghép MVP).
-- Requires migrations/0046_ai_import_jobs.sql and policies/0029_ai_import_policies.sql.
-- Owner decision 10/12/2026: staff who manage tour ghép may upload; only the
-- owner (SUPER_ADMIN / CEO) or a person he names approves. To name someone
-- else, give their role ai_import.approve in Admin → Vai trò.
-- Roles that do not exist yet are skipped. Safe to re-run.

insert into permissions (key, module, action, description) values
  ('ai_import.run', 'ai_import', 'run', 'Tải file nhà cung cấp lên để AI đọc thành bản nháp (Nhập bằng AI)'),
  ('ai_import.approve', 'ai_import', 'approve', 'Đối chiếu bản nháp AI với file gốc, từ chối hoặc nhập thành tour nháp')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CEO', 'MARKETING', 'OPS_MANAGER', 'PRODUCT', 'CONTENT_EDITOR')
  and p.key = 'ai_import.run'
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'CEO')
  and p.key = 'ai_import.approve'
on conflict do nothing;
