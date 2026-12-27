-- 0061_group_tour_code_mv_prefix.sql
-- Purpose (owner 23/12/2026): every internal tour code starts with a fixed MV_,
-- so the supplier's ký hiệu is no longer the first thing people read:
--   THS_TQ_001 -> MV_THS_TQ_001. Numbers do not change.
--
-- Changes existing data: adds MV_ to every code in the old three-part format,
-- hidden (deleted) tours too, so a number is never issued twice. Safe to re-run.
-- group_tours.updated_at moves for the renamed rows (set_updated_at trigger).
--
-- ORDER ON PRODUCTION: deploy the app FIRST. An app older than this change
-- cannot read MV_ codes and hides those tours in Admin (the public site
-- never selects internal_code, so it is not affected).
-- Then run this file together with policies/0043 (one transaction).
--
-- Rollback (BEFORE rolling back the app; with the policies/0043 rollback):
--   alter table group_tours drop constraint if exists group_tours_internal_code_format;
--   update group_tours set internal_code = substr(internal_code, 4)
--     where internal_code ~ '^MV_[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$';
--   alter table group_tours add constraint group_tours_internal_code_format
--     check (internal_code is null or internal_code ~ '^[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$');

alter table group_tours drop constraint if exists group_tours_internal_code_format;

update group_tours
  set internal_code = 'MV_' || internal_code
  where internal_code ~ '^[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$';

alter table group_tours add constraint group_tours_internal_code_format
  check (internal_code is null or internal_code ~ '^MV_[A-Z0-9]{2,10}_[A-Z]{2,3}_[0-9]{3,4}$');
