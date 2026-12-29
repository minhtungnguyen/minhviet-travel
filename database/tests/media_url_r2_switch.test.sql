-- media_url_r2_switch.test.sql
-- Rehearses scripts/vps/r2/doi-dia-chi.sql and quay-lai-dia-chi.sql.
-- Throw-away local Postgres only. Fake data only.
\set ON_ERROR_STOP 1
set client_min_messages = warning;

insert into group_tours (id, website_id, market, slug, name, summary, duration_days, duration_nights, region, status, gallery, passport_sample, download_forms, updated_at) values
  ('76000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000003', 'INTERNATIONAL', 'r2-gia', 'Tour giả', 'Tóm tắt', 4, 3, 'Hồng Kông', 'DRAFT',
   '[{"src":"https://x.supabase.co/storage/v1/object/public/media-public/a.jpg","alt":"A"},{"src":"/images/b.jpg","alt":"B"}]',
   '{"src":"https://x.supabase.co/storage/v1/object/public/media-public/a.jpg","alt":"Mẫu"}',
   '[{"kind":"GUIDE","label":"X","url":"https://x.supabase.co/storage/v1/object/public/media-public/f.pdf","fileName":"f.pdf","mime":"application/pdf","sizeBytes":100}]',
   '2026-01-01');
-- A post already published: its trigger refuses any edit, the switch must still pass and keep the status.
alter table share_kit_posts disable trigger user;
insert into share_kit_posts (id, website_id, content_type, content_ref, content_title, content_path, channel, caption, utm_campaign, share_url, image_url, status) values
  ('76000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000003', 'article', 'x', 'X', '/x', 'facebook', 'X', 'x', 'https://x.test/x',
   'https://x.supabase.co/storage/v1/object/public/media-public/a.jpg', 'shared');
alter table share_kit_posts enable trigger user;
insert into custom_tour_programs (id, website_id, slug, draft, content) values
  ('76000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000003', 'r2-gia', '{"image":{"src":"https://x.supabase.co/storage/v1/object/public/media-public/a.jpg"}}', '{"image":{"src":"https://x.supabase.co/storage/v1/object/public/media-public/b.jpg"}}');
create temp table before_switch as select to_jsonb(g) j from group_tours g where id = '76000000-0000-4000-8000-000000000001';

\o /dev/null
\ir ../../scripts/vps/r2/doi-dia-chi.sql
\ir ../../scripts/vps/r2/doi-dia-chi.sql
\o

do $$ begin
  assert (select gallery->0->>'src' = '/kho-anh/a.jpg' and gallery->1->>'src' = '/images/b.jpg' and passport_sample->>'src' = '/kho-anh/a.jpg'
          and download_forms->0->>'url' = '/kho-anh/f.pdf' from group_tours where id = '76000000-0000-4000-8000-000000000001'), 'tour addresses switched';
  assert (select image_url = '/kho-anh/a.jpg' and status = 'shared' from share_kit_posts where id = '76000000-0000-4000-8000-000000000002'), 'published post switched, status kept';
  assert (select count(*) from media_url_backup_r2 where row_id = '76000000-0000-4000-8000-000000000001' and old_value like '%supabase.co%') = 3, 'old values kept after running twice';
  assert (select draft->'image'->>'src' = '/kho-anh/a.jpg' and content->'image'->>'src' = '/kho-anh/b.jpg' and draft_version = 1 from custom_tour_programs where id = '76000000-0000-4000-8000-000000000003'), 'sample programme switched, draft version kept';
  assert not exists (select 1 from pg_trigger where not tgisinternal and tgenabled = 'D' and tgrelid in ('group_tours'::regclass, 'share_kit_posts'::regclass, 'combos'::regclass)), 'triggers back on';
  assert not has_table_privilege('authenticated', 'media_url_backup_r2', 'select') and not has_table_privilege('anon', 'media_url_backup_r2', 'select'), 'backup table closed';
end $$;

\ir ../../scripts/vps/r2/quay-lai-dia-chi.sql

do $$ begin
  assert (select to_jsonb(g) = b.j from group_tours g, before_switch b where g.id = '76000000-0000-4000-8000-000000000001'), 'going back restores the row exactly, updated_at included';
  assert (select image_url like 'https://x.supabase.co/%/a.jpg' from share_kit_posts where id = '76000000-0000-4000-8000-000000000002'), 'post restored';
end $$;

delete from custom_tour_programs where id = '76000000-0000-4000-8000-000000000003';
delete from group_tours where id = '76000000-0000-4000-8000-000000000001';
alter table share_kit_posts disable trigger user;
delete from share_kit_posts where id = '76000000-0000-4000-8000-000000000002';
alter table share_kit_posts enable trigger user;
drop table media_url_backup_r2;
\echo media_url_r2_switch: ok
