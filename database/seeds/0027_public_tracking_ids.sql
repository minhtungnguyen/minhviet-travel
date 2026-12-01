-- 0027_public_tracking_ids.sql
-- Purpose: let the public website read the two Google tracking ids saved
-- in Admin → Settings → Analytics, so the root layout can load Google Tag
-- Manager (GA4 runs as a tag inside the container).
--
-- Why: seed 0010 created analytics.gtm_container_id and
-- analytics.ga4_measurement_id as INTERNAL. Anon may only read PUBLIC
-- definitions/values (policies 0003 public_read_public_setting_values and
-- 0014 public_read_public_setting_definitions), so the cookie-less client
-- used by every public page got 0 rows for them (verified on production
-- 2026-12-01 with `set local role anon`).
--
-- Scope: exactly these two keys. A GTM container id / GA4 measurement id
-- is not a secret (it is printed in every page that loads it). Nothing
-- else changes visibility: facebook.pixel_id, tiktok.pixel_id, smtp.*,
-- webhook.*, ai.* and the rest stay INTERNAL. No policy, table or value
-- is changed, so values saved in Admin are kept.
--
-- Safe to re-run.

update setting_definitions
set visibility = 'PUBLIC',
    description = case key
      when 'analytics.gtm_container_id' then 'Mã Google Tag Manager (GTM-XXXXXXX). Có mã này thì web chỉ nạp GTM; GA4 cấu hình trong GTM.'
      when 'analytics.ga4_measurement_id' then 'Mã đo lường GA4 (G-XXXXXXX). Chỉ nạp trực tiếp khi chưa có mã GTM, để không đếm trùng.'
    end
where key in ('analytics.gtm_container_id', 'analytics.ga4_measurement_id')
  and is_secret = false;
