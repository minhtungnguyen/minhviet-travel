-- 0020_partners.sql
-- Permissions for Admin → Đối tác + the starting partner list (names and
-- categories only; logos are uploaded in Admin from each brand's official
-- artwork). Mirrors PARTNER_SEED in lib/partners/partners.ts.
-- Requires migrations/0028_partners.sql and policies/0016_partners_policies.sql.
-- Safe to re-run: the starting list is only inserted while the site has no
-- partners at all, so it never brings back partners staff removed.

insert into permissions (key, module, action, description) values
  ('cms.partner.read', 'cms', 'read', 'Xem danh sách đối tác và logo'),
  ('cms.partner.manage', 'cms', 'manage', 'Thêm, sửa, sắp xếp, bật/tắt đối tác và logo')
on conflict (key) do update set description = excluded.description;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'MARKETING')
  and p.key in ('cms.partner.read', 'cms.partner.manage')
on conflict do nothing;

insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key in ('SALES', 'OPERATION', 'BOOKING', 'VIEWER') and p.key = 'cms.partner.read'
on conflict do nothing;

insert into partners (website_id, name, category, show_on_home, position)
select v.website_id::uuid, v.name, v.category::partner_category, v.show_on_home, v.position from (values
  ('00000000-0000-4000-8000-000000000003', 'Vietnam Airlines', 'AIRLINE', true, 0),
  ('00000000-0000-4000-8000-000000000003', 'Vietjet Air', 'AIRLINE', true, 1),
  ('00000000-0000-4000-8000-000000000003', 'Bamboo Airways', 'AIRLINE', true, 2),
  ('00000000-0000-4000-8000-000000000003', 'Vietravel Airlines', 'AIRLINE', true, 3),
  ('00000000-0000-4000-8000-000000000003', 'Singapore Airlines', 'AIRLINE', false, 4),
  ('00000000-0000-4000-8000-000000000003', 'Korean Air', 'AIRLINE', false, 5),
  ('00000000-0000-4000-8000-000000000003', 'ANA', 'AIRLINE', false, 6),
  ('00000000-0000-4000-8000-000000000003', 'Qatar Airways', 'AIRLINE', false, 7),
  ('00000000-0000-4000-8000-000000000003', 'Emirates', 'AIRLINE', false, 8),
  ('00000000-0000-4000-8000-000000000003', 'Vinpearl', 'HOTEL', true, 0),
  ('00000000-0000-4000-8000-000000000003', 'Marriott', 'HOTEL', true, 1),
  ('00000000-0000-4000-8000-000000000003', 'Accor', 'HOTEL', true, 2),
  ('00000000-0000-4000-8000-000000000003', 'InterContinental', 'HOTEL', true, 3),
  ('00000000-0000-4000-8000-000000000003', 'Novotel', 'HOTEL', false, 4),
  ('00000000-0000-4000-8000-000000000003', 'Pullman', 'HOTEL', false, 5),
  ('00000000-0000-4000-8000-000000000003', 'Mường Thanh', 'HOTEL', false, 6),
  ('00000000-0000-4000-8000-000000000003', 'Mövenpick', 'HOTEL', false, 7),
  ('00000000-0000-4000-8000-000000000003', 'Ambassador Cruise', 'CRUISE', true, 0),
  ('00000000-0000-4000-8000-000000000003', 'Halora Holdings', 'CRUISE', true, 1),
  ('00000000-0000-4000-8000-000000000003', 'Sun World', 'ATTRACTION', true, 0),
  ('00000000-0000-4000-8000-000000000003', 'VinWonders', 'ATTRACTION', true, 1),
  ('00000000-0000-4000-8000-000000000003', 'TTC World', 'ATTRACTION', false, 2),
  ('00000000-0000-4000-8000-000000000003', 'NovaWorld Phan Thiết', 'ATTRACTION', false, 3),
  ('00000000-0000-4000-8000-000000000003', 'Happy Land Mộc Châu', 'ATTRACTION', false, 4),
  ('00000000-0000-4000-8000-000000000003', 'Bảo hiểm DBV', 'INSURANCE', true, 0)
) as v(website_id, name, category, show_on_home, position)
where not exists (select 1 from partners where website_id = '00000000-0000-4000-8000-000000000003');
