-- 0026_partner_logos.sql
-- Brief item 05 (partner logo strip), owner decisions 30/11/2026:
--   * Official airline logos now ship in /public/images/doi-tac/ and are
--     attached to the matching partners (only where no logo is set yet, so
--     a logo uploaded in Admin is never overwritten).
--   * Flamingo and Sun PhuQuoc Airways replace Bamboo Airways and
--     Vietravel Airlines: the two old ones are switched off (not deleted,
--     can be switched back on in Admin → Đối tác), the two new ones are
--     added and shown on the homepage.
-- Data only, no schema change. Safe to re-run.
-- Applies to every website that already has the starting partner list.

with sites as (
  select distinct website_id from partners where deleted_at is null and lower(name) = 'vietnam airlines'
)
insert into partners (website_id, name, category, logo_url, show_on_home, position)
select s.website_id, v.name, v.category::partner_category, v.logo_url, true, v.position
from sites s
cross join (values
  ('Sun PhuQuoc Airways', 'AIRLINE', '/images/doi-tac/sun-phuquoc-airways.svg', 2),
  ('Flamingo', 'HOTEL', null, 1)
) as v(name, category, logo_url, position)
where not exists (
  select 1 from partners p where p.website_id = s.website_id and lower(p.name) = lower(v.name) and p.deleted_at is null
);

update partners set is_active = false, show_on_home = false
where deleted_at is null and lower(name) in ('bamboo airways', 'vietravel airlines') and is_active;

update partners p set logo_url = v.logo_url
from (values
  ('vietnam airlines', '/images/doi-tac/vietnam-airlines.svg'),
  ('vietjet air', '/images/doi-tac/vietjet-air.svg'),
  ('sun phuquoc airways', '/images/doi-tac/sun-phuquoc-airways.svg'),
  ('singapore airlines', '/images/doi-tac/singapore-airlines.svg'),
  ('korean air', '/images/doi-tac/korean-air.svg'),
  ('ana', '/images/doi-tac/all-nippon-airways.svg'),
  ('qatar airways', '/images/doi-tac/qatar-airways.svg'),
  ('emirates', '/images/doi-tac/emirates.svg')
) as v(name, logo_url)
where lower(p.name) = v.name and p.deleted_at is null and (p.logo_url is null or p.logo_url = '');
