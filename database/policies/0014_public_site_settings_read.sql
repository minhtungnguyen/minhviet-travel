-- 0014_public_site_settings_read.sql
-- Purpose: let the public website read the PUBLIC settings it shows
-- (hotline, address, Zalo, social links, headline figures) without
-- logging in.
--
-- Why it is needed: `public_read_public_setting_values` (0003) lets anon
-- read setting_values whose definition is PUBLIC, but it checks that with
-- a subquery on setting_definitions, and anon had no SELECT policy on
-- setting_definitions at all. Under RLS that subquery sees zero rows, so
-- anon could read nothing (verified on prod 2026-11-29: anon sees 0
-- definitions, 0 values). This adds the missing, narrowly scoped read.
--
-- Only PUBLIC definitions are exposed; INTERNAL ones (SMTP, webhook,
-- pixel ids...) stay staff-only. No existing policy is changed or dropped.

create policy "public_read_public_setting_definitions" on setting_definitions
  for select to anon
  using (visibility = 'PUBLIC');
