-- production/0002_cms_block_definitions.sql
-- Reference data the CMS needs on EVERY database, production included.
--
-- Found 2026-12-07 (mục 21): prod had 0 rows in cms_block_definitions
-- because the only seed that filled it (0005_cms_navigation_forms_seo.sql)
-- is dev-only (it also inserts example pages). Result: Admin → Nội dung
-- trang could never save on production ("Unknown block definition key
-- \"CUSTOM\""); every page kept serving its code seed.
--
-- Only the block-definition catalogue from 0005, nothing else. Idempotent:
-- existing keys are left as they are. Deletes nothing.
insert into cms_block_definitions (key, name, status) values
  ('HERO', 'Hero', 'ACTIVE'),
  ('RICH_TEXT', 'Rich Text', 'ACTIVE'),
  ('IMAGE', 'Image', 'ACTIVE'),
  ('VIDEO', 'Video', 'ACTIVE'),
  ('GALLERY', 'Gallery', 'ACTIVE'),
  ('CARDS', 'Cards', 'ACTIVE'),
  ('PRODUCT_CARDS', 'Product Cards', 'ACTIVE'),
  ('DESTINATION_CARDS', 'Destination Cards', 'ACTIVE'),
  ('TIMELINE', 'Timeline', 'ACTIVE'),
  ('STATISTICS', 'Statistics', 'ACTIVE'),
  ('TESTIMONIALS', 'Testimonials', 'ACTIVE'),
  ('FAQ', 'FAQ', 'ACTIVE'),
  ('CTA', 'Call to Action', 'ACTIVE'),
  ('FORM', 'Form', 'ACTIVE'),
  ('LOGO_GRID', 'Logo Grid', 'ACTIVE'),
  ('CASE_STUDIES', 'Case Studies', 'ACTIVE'),
  ('RELATED_CONTENT', 'Related Content', 'ACTIVE'),
  ('SERVICE_SELECTOR', 'Service Selector', 'ACTIVE'),
  ('SEARCH_PLACEHOLDER', 'Search Placeholder', 'ACTIVE'),
  ('CUSTOM', 'Custom', 'ACTIVE')
on conflict (key) do nothing;
