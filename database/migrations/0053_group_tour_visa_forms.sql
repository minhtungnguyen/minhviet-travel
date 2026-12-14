-- 0053_group_tour_visa_forms.sql
-- Tour ghép quốc tế bước C (owner 14/12/2026):
--   1. visa_info: thủ tục visa / giấy thông hành dạng chữ (hiện trên web).
--   2. passport_sample: ảnh mẫu chụp hộ chiếu {src, alt} lấy từ Thư viện ảnh.
--   3. download_forms: file khách tải về, tối đa 10 MB mỗi file, tối đa 10
--      file, chỉ từ bucket media-public. Hai loại (owner 14/12/2026):
--        FORM  = tờ khai khách điền (vd tờ khai thông tin visa đoàn): BẮT BUỘC Word;
--        GUIDE = tài liệu hướng dẫn để đọc: PDF hoặc Word.
-- Needs migration 0052 first (same release train). Additive only.
--
-- Rollback (policies/0035 rollback first, then):
--   alter table group_tours
--     drop constraint if exists group_tours_visa_info_length,
--     drop constraint if exists group_tours_passport_sample_shape,
--     drop constraint if exists group_tours_download_forms_shape,
--     drop column if exists visa_info,
--     drop column if exists passport_sample,
--     drop column if exists download_forms;
--   drop function if exists group_tour_download_forms_valid(jsonb);

alter table group_tours
  add column if not exists visa_info text,
  add column if not exists passport_sample jsonb,
  add column if not exists download_forms jsonb not null default '[]'::jsonb;

-- Each file: {kind, label, url, fileName, mime, sizeBytes}; https URL of media-public only.
create or replace function group_tour_download_forms_valid(forms jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(forms) = 'array'
     and jsonb_array_length(forms) <= 10
     and not exists (
       select 1 from jsonb_array_elements(forms) f
       where jsonb_typeof(f) <> 'object'
          or coalesce(length(btrim(f->>'label')), 0) = 0
          or coalesce(f->>'url', '') !~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/media-public/[^?#]+$'
          or coalesce(f->>'kind', '') not in ('FORM', 'GUIDE')
          or coalesce(f->>'mime', '') not in (
               'application/pdf',
               'application/msword',
               'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
          or (f->>'kind' = 'FORM' and f->>'mime' = 'application/pdf')
          or jsonb_typeof(f->'sizeBytes') <> 'number'
          or (f->>'sizeBytes')::numeric not between 1 and 10485760
     )
$$;

alter table group_tours
  drop constraint if exists group_tours_visa_info_length,
  add constraint group_tours_visa_info_length check (visa_info is null or length(visa_info) <= 8000),
  drop constraint if exists group_tours_passport_sample_shape,
  add constraint group_tours_passport_sample_shape check (
    passport_sample is null
    or (jsonb_typeof(passport_sample) = 'object'
        and coalesce(length(passport_sample->>'src'), 0) between 1 and 2000
        and coalesce(passport_sample->>'src', '') ~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/media-public/[^?#]+$')
  ),
  drop constraint if exists group_tours_download_forms_shape,
  add constraint group_tours_download_forms_shape check (group_tour_download_forms_valid(download_forms));
