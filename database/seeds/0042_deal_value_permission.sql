-- 0042_deal_value_permission.sql
-- sales.deal_value.manage (policies/0026_lead_pipeline_policies.sql) for the
-- R1 roles CEO and SALES_MANAGER (seeds/0031). On a fresh environment the
-- policy files run before the seeds, so 0026 cannot grant these two itself;
-- on production (0031 already applied) 0026 grants them and this is a no-op.
-- Idempotent. Rollback: delete the role_permissions rows of this permission.

insert into permissions (key, module, action, description)
values ('sales.deal_value.manage', 'sales', 'manage', 'Xem và sửa giá trị dự kiến, doanh số của khách')
on conflict (key) do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'CEO', 'SALES_MANAGER')
  and p.key = 'sales.deal_value.manage'
on conflict (role_id, permission_id) do nothing;
