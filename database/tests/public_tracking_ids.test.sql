-- public_tracking_ids.test.sql
-- RLS test for seeds/0010 + seeds/0027: the anon client of the public site
-- can read the GTM/GA4 ids saved in Admin, and nothing else that is
-- INTERNAL. Throw-away local Postgres only (database/tests/run.sh).
\set ON_ERROR_STOP 1
set client_min_messages = warning;

-- Values as Admin saves them (ORGANIZATION scope, seed organization).
insert into setting_values (setting_definition_id, scope_level, scope_resource_id, value)
select id, 'ORGANIZATION', '00000000-0000-4000-8000-000000000001', v.value
from setting_definitions sd
join (values
  ('analytics.gtm_container_id', '"GTM-TEST123"'::jsonb),
  ('analytics.ga4_measurement_id', '"G-TEST12345"'::jsonb),
  ('facebook.pixel_id', '"999"'::jsonb),
  ('smtp.host', '"smtp.internal"'::jsonb)
) as v(key, value) on v.key = sd.key
on conflict do nothing;

begin;
set local role anon;
do $$
declare
  public_keys text[];
  leaked int;
begin
  select array_agg(sd.key order by sd.key) into public_keys
  from setting_values sv join setting_definitions sd on sd.id = sv.setting_definition_id
  where sd.key like 'analytics.%';
  if public_keys is distinct from array['analytics.ga4_measurement_id', 'analytics.gtm_container_id'] then
    raise exception 'FAIL anon cannot read both tracking ids: %', public_keys;
  end if;

  select count(*) into leaked from setting_values sv join setting_definitions sd on sd.id = sv.setting_definition_id
  where sd.key in ('facebook.pixel_id', 'smtp.host');
  if leaked <> 0 then raise exception 'FAIL anon reads INTERNAL settings (% rows)', leaked; end if;

  select count(*) into leaked from setting_definitions where visibility <> 'PUBLIC' or is_secret;
  if leaked <> 0 then raise exception 'FAIL anon sees % non-PUBLIC definitions', leaked; end if;
end $$;
rollback;

do $$
declare n int;
begin
  select count(*) into n from setting_definitions
  where visibility = 'PUBLIC' and (namespace in ('smtp', 'webhook', 'ai') or key in ('facebook.pixel_id', 'tiktok.pixel_id') or is_secret);
  if n <> 0 then raise exception 'FAIL % secret/internal definitions became PUBLIC', n; end if;
end $$;

select 'PASS public_tracking_ids' as result;
