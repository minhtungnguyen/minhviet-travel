-- 0032_lead_assign_permission.sql
-- forms.submission.assign (policies/0022_lead_scope.sql) for the R1 roles
-- CEO and SALES_MANAGER (seeds/0031). On a fresh environment the policy
-- files run before the seeds, so 0022 cannot grant these two itself; on
-- production (0031 already applied) 0022 grants them and this is a no-op.
-- Idempotent. Rollback: delete the two role_permissions rows.

insert into permissions (key, module, action, description)
values ('forms.submission.assign', 'forms', 'assign', 'Giao / chuyển yêu cầu tư vấn cho nhân viên khác')
on conflict (key) do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id
from roles r, permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'CEO', 'SALES_MANAGER')
  and p.key = 'forms.submission.assign'
on conflict (role_id, permission_id) do nothing;
