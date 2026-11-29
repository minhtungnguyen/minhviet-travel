-- The one row of seeds/0005 that production needs: the `contact` form that
-- lib/leads/lead-channels.ts saves website leads against
-- (form_submissions.form_id). The rest of 0005 is example CMS content.
insert into forms (id, website_id, key, name, status) values
  ('00000000-0000-4000-8000-000000000120', '00000000-0000-4000-8000-000000000003', 'contact', 'Liên hệ tư vấn', 'ACTIVE')
on conflict (id) do nothing;
