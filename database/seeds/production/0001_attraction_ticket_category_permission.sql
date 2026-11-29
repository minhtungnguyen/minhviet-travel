-- production/0001_attraction_ticket_category_permission.sql
-- The permission part of 0008_attraction_ticket_categories.sql, without the
-- category taxonomy/demo-product assignments that depend on the dev-only
-- 0007 demo seed. Identical statements, upsert-safe, so running both on dev
-- is harmless.

insert into permissions (key, module, action, description) values
  ('attraction_ticket.category.write', 'attraction_ticket', 'update', 'Create/edit attraction ticket category taxonomy')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('MANAGER', 'MARKETING') and p.key = 'attraction_ticket.category.write'
on conflict do nothing;
