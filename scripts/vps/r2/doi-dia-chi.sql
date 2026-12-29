-- Đổi địa chỉ ảnh đã lưu trong dữ liệu: Supabase -> /kho-anh/ (R2).
-- SỬA DỮ LIỆU THẬT: chỉ chạy khi chủ dự án duyệt, sau khi đã chép và đối
-- chiếu đủ ảnh, và sau migration 0076. Xem docs/van-hanh/kho-anh-r2.md.
-- Giá trị cũ được cất vào media_url_backup_r2 trước khi sửa. Tất cả trong một
-- giao dịch: lỗi ở đâu thì không dòng nào bị đổi. Chạy lại nhiều lần được.
-- Quay lại: quay-lai-dia-chi.sql.
begin;

create table if not exists media_url_backup_r2 (
  table_name text not null,
  column_name text not null,
  row_id uuid not null,
  old_value text not null,
  saved_at timestamptz not null default now(),
  primary key (table_name, column_name, row_id)
);
alter table media_url_backup_r2 enable row level security;
revoke all on media_url_backup_r2 from public, anon, authenticated;

do $$
declare
  place record;
  old_url constant text := 'https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/media-public/';
  changed bigint;
begin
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
    execute format(
      'insert into media_url_backup_r2 (table_name, column_name, row_id, old_value)
       select %L, %L, id, %I::text from %I where %I::text ~ $1
       on conflict (table_name, column_name, row_id) do update set old_value = excluded.old_value, saved_at = now()',
      place.tbl, place.col, place.col, place.tbl, place.col) using old_url;
    -- Trigger tắt trong giao dịch này: đổi địa chỉ ảnh không phải là sửa nội
    -- dung, nên bài đã duyệt giữ nguyên đã duyệt và "sửa lần cuối" không đổi.
    -- Ràng buộc CHECK vẫn áp dụng.
    execute format('alter table %I disable trigger user', place.tbl);
    execute format('update %I set %I = regexp_replace(%I::text, $1, ''/kho-anh/'', ''g'')::%s where %I::text ~ $1',
      place.tbl, place.col, place.col, place.typ, place.col) using old_url;
    get diagnostics changed = row_count;
    execute format('alter table %I enable trigger user', place.tbl);
    raise notice '%.%: % dòng', place.tbl, place.col, changed;
  end loop;
end $$;

-- Để đối chiếu: số dòng đã cất theo từng nơi.
select table_name, column_name, count(*) from media_url_backup_r2 group by 1, 2 order by 1, 2;

commit;
