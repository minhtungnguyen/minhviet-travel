-- Quay lại sau doi-dia-chi.sql: /kho-anh/ -> địa chỉ Supabase, lấy từ bảng cất
-- media_url_backup_r2. Chỉ đổi địa chỉ, nên những gì nhân viên sửa sau đó vẫn
-- giữ nguyên. Ảnh tải lên sau khi bật R2 phải có trên Supabase trước:
-- chạy `chep-anh.mjs chep-nguoc` (docs/van-hanh/kho-anh-r2.md).
begin;

do $$
declare
  place record;
  prefix text;
  changed bigint;
begin
  select substring(old_value from 'https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/media-public/')
    into prefix from media_url_backup_r2 limit 1;
  if prefix is null then raise exception 'Bảng cất media_url_backup_r2 trống: không có gì để quay lại'; end if;

  for place in
    select * from (values
      ('ai_import_jobs', 'checks', 'jsonb'), ('ai_import_jobs', 'reviewed_extraction', 'jsonb'),
      ('cms_blocks', 'config', 'jsonb'), ('combos', 'gallery', 'jsonb'),
      ('custom_tour_programs', 'draft', 'jsonb'), ('custom_tour_programs', 'content', 'jsonb'),
      ('student_tour_programs', 'draft', 'jsonb'), ('student_tour_programs', 'content', 'jsonb'),
      ('group_tours', 'gallery', 'jsonb'), ('group_tours', 'passport_sample', 'jsonb'), ('group_tours', 'download_forms', 'jsonb'),
      ('promo_banners', 'image_desktop', 'text'), ('promo_banners', 'image_mobile', 'text'),
      ('share_kit_posts', 'image_url', 'text'), ('showroom_areas', 'cover_image', 'text'), ('showroom_items', 'gallery', 'jsonb'),
      -- 29/12/2026 chưa dòng nào có ảnh Thư viện, để đây phòng khi thêm sau đó.
      ('attraction_products', 'image_url', 'text'), ('attraction_products', 'gallery_images', 'jsonb'), ('attraction_venues', 'image_url', 'text'),
      ('content_articles', 'body', 'jsonb'), ('content_articles', 'deal', 'jsonb'), ('content_categories', 'landing', 'jsonb'),
      ('partners', 'logo_url', 'text'), ('setting_values', 'value', 'jsonb'), ('visa_catalog_entries', 'image_src', 'text')
    ) as p(tbl, col, typ)
  loop
    execute format('alter table %I disable trigger user', place.tbl);
    -- Cả giá trị là địa chỉ (text), hoặc một chuỗi trong JSON bắt đầu bằng nó.
    execute format('update %I set %I = regexp_replace(%I::text, ''(^|")/kho-anh/'', ''\1'' || $1, ''g'')::%s where %I::text ~ ''(^|")/kho-anh/''',
      place.tbl, place.col, place.col, place.typ, place.col) using prefix;
    get diagnostics changed = row_count;
    execute format('alter table %I enable trigger user', place.tbl);
    raise notice '%.%: % dòng', place.tbl, place.col, changed;
  end loop;
end $$;

commit;
