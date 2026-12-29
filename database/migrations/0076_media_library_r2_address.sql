-- 0076_media_library_r2_address.sql
-- Ảnh Thư viện chuyển sang Cloudflare R2 (owner duyệt thiết kế 29/12/2026):
-- file có thêm địa chỉ /kho-anh/<file> trên chính website. Migration 0053 chỉ
-- cho "ảnh mẫu hộ chiếu" và "form khai báo" của tour ghép dùng địa chỉ
-- Supabase; ở đây cho phép thêm địa chỉ mới. Không sửa dữ liệu. Địa chỉ cũ
-- vẫn hợp lệ, nên chạy trước hay sau khi web lên bản mới đều được, miễn là
-- trước khi bật MEDIA_STORE=r2. Chạy lại nhiều lần được.
--
-- Rollback: chỉ khi không còn tour nào dùng /kho-anh/ (scripts/vps/r2/quay-lai-dia-chi.sql),
-- rồi chạy lại phần function + constraint tương ứng của 0053.

create or replace function group_tour_download_forms_valid(forms jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(forms) = 'array'
     and jsonb_array_length(forms) <= 10
     and not exists (
       select 1 from jsonb_array_elements(forms) f
       where jsonb_typeof(f) <> 'object'
          or coalesce(length(btrim(f->>'label')), 0) = 0
          or coalesce(f->>'url', '') !~ '^(https://[A-Za-z0-9.-]+/storage/v1/object/public/media-public/[^?#]+|/kho-anh/[A-Za-z0-9_-][A-Za-z0-9._/-]*)$'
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
  drop constraint if exists group_tours_passport_sample_shape,
  add constraint group_tours_passport_sample_shape check (
    passport_sample is null
    or (jsonb_typeof(passport_sample) = 'object'
        and coalesce(length(passport_sample->>'src'), 0) between 1 and 2000
        and coalesce(passport_sample->>'src', '') ~ '^(https://[A-Za-z0-9.-]+/storage/v1/object/public/media-public/[^?#]+|/kho-anh/[A-Za-z0-9_-][A-Za-z0-9._/-]*)$')
  );
