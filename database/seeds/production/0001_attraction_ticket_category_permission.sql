-- production/0001_attraction_ticket_category_permission.sql
-- The permission part of 0008_attraction_ticket_categories.sql, without the
-- category taxonomy/demo-product assignments that depend on the dev-only
-- 0007 demo seed. Same grants as 0008 (SUPER_ADMIN, ADMIN, MANAGER, MARKETING)
-- so it also works when it runs after policies/0007's backfill. Identical statements, upsert-safe, so running both on dev
-- is harmless.

insert into permissions (key, module, action, description) values
  ('attraction_ticket.category.write', 'attraction_ticket', 'update', 'Create/edit attraction ticket category taxonomy')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'MARKETING') and p.key = 'attraction_ticket.category.write'
on conflict do nothing;
