-- 0081_ai_import_student_tours.sql
-- Purpose (Tour học sinh, phần 2, owner 30/12/2026): AI Import also reads the
-- programmes made for schools and writes them into student_tour_programs
-- (migration 0080) as DRAFTS.
--
--   ai_import_jobs.product_type  + 'student_tour'
--   ai_import_items              + target_student_program_id
--   ai_import_items_guard()      school programmes follow the rules of
--                                Tour thiết kế riêng; tours, hotels and
--                                programmes behave exactly as in 0079
--
-- Additive only. Requires 0079 and 0080. No new permission, no new policy.
--
-- Rollback (programmes already imported stay):
--   delete from ai_import_jobs where product_type = 'student_tour';
--   alter table ai_import_items drop constraint if exists ai_import_items_one_target;
--   alter table ai_import_items drop column if exists target_student_program_id;
--   alter table ai_import_items add constraint ai_import_items_one_target
--     check (num_nonnulls(target_tour_id, target_showroom_item_id, target_program_id) <= 1);
--   alter table ai_import_jobs drop constraint if exists ai_import_jobs_product_type_check;
--   alter table ai_import_jobs add constraint ai_import_jobs_product_type_check
--     check (product_type in ('group_tour', 'hotel', 'cruise', 'custom_tour'));
--   -- then re-run ai_import_items_guard() from migrations/0079.

alter table ai_import_jobs drop constraint if exists ai_import_jobs_product_type_check;
alter table ai_import_jobs add constraint ai_import_jobs_product_type_check
  check (product_type in ('group_tour', 'hotel', 'cruise', 'custom_tour', 'student_tour'));

alter table ai_import_items
  add column if not exists target_student_program_id uuid references student_tour_programs(id) on delete set null;

create index if not exists ai_import_items_student_program_idx
  on ai_import_items(target_student_program_id) where target_student_program_id is not null;

alter table ai_import_items drop constraint if exists ai_import_items_one_target;
alter table ai_import_items add constraint ai_import_items_one_target
  check (num_nonnulls(target_tour_id, target_showroom_item_id, target_program_id, target_student_program_id) <= 1);

create or replace function ai_import_items_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  job record;
  item_count integer;
  is_hotel boolean;
  is_program boolean;
  is_student boolean;
begin
  new.updated_at := now();
  -- Server maintenance (service role, no auth.uid()) may write anything.
  if auth.uid() is null then
    return new;
  end if;

  select id, website_id, status, created_by, checks, product_type into job from ai_import_jobs where id = new.job_id;
  if job.id is null then
    raise exception 'Không tìm thấy việc nhập';
  end if;
  is_program := job.product_type = 'custom_tour';
  is_student := job.product_type = 'student_tour';
  is_hotel := job.product_type not in ('group_tour', 'custom_tour', 'student_tour');

  if tg_op = 'INSERT' then
    if not auth_has_permission('ai_import.approve') then
      raise exception 'Chỉ người được giao quyền duyệt mới quyết định từng mục';
    end if;
    if job.status <> 'ready' then
      raise exception 'Việc nhập này không còn chờ duyệt';
    end if;
    new.website_id := job.website_id;
    item_count := ai_import_job_item_count(job.product_type, job.checks);
    if new.item_index >= item_count then
      raise exception 'Không có mục số % trong bản nháp', new.item_index + 1;
    end if;
    if new.status not in ('importing', 'rejected') then
      raise exception 'Mục mới chỉ có thể "đang nhập" hoặc "từ chối"';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    new.created_at := now();
    new.target_tour_id := null;
    new.target_program_id := null;
    new.target_student_program_id := null;
    -- Hotels: "fill_existing" names the hotel up front (it already exists); a new draft gets it on "imported".
    if not (is_hotel and new.write_mode = 'fill_existing') then
      new.target_showroom_item_id := null;
    end if;
    new.published := false;
    new.verify_status := null;
    new.verification := null;
    new.error := null;
  else
    -- The tour / hotel or the reviewer's profile was deleted (FK on delete set null): nothing else
    -- changes, let it through (only when the referenced row is really gone).
    if (to_jsonb(new) - 'target_tour_id' - 'target_showroom_item_id' - 'target_program_id' - 'target_student_program_id' - 'reviewed_by' - 'updated_at')
         = (to_jsonb(old) - 'target_tour_id' - 'target_showroom_item_id' - 'target_program_id' - 'target_student_program_id' - 'reviewed_by' - 'updated_at')
       and (new.target_tour_id is not distinct from old.target_tour_id
            or (new.target_tour_id is null and not exists (select 1 from group_tours where id = old.target_tour_id)))
       and (new.target_showroom_item_id is not distinct from old.target_showroom_item_id
            or (new.target_showroom_item_id is null and not exists (select 1 from showroom_items where id = old.target_showroom_item_id)))
       and (new.target_program_id is not distinct from old.target_program_id
            or (new.target_program_id is null and not exists (select 1 from custom_tour_programs where id = old.target_program_id)))
       and (new.target_student_program_id is not distinct from old.target_student_program_id
            or (new.target_student_program_id is null and not exists (select 1 from student_tour_programs where id = old.target_student_program_id)))
       and (new.reviewed_by is not distinct from old.reviewed_by
            or (new.reviewed_by is null and not exists (select 1 from user_profiles where id = old.reviewed_by))) then
      return new;
    end if;
    if new.id is distinct from old.id or new.job_id is distinct from old.job_id
       or new.website_id is distinct from old.website_id or new.item_index is distinct from old.item_index
       or new.created_at is distinct from old.created_at then
      raise exception 'Không được đổi mục của quyết định này';
    end if;
    if not auth_has_permission('ai_import.approve') then
      raise exception 'Chỉ người được giao quyền duyệt mới quyết định từng mục';
    end if;

    if new.status is distinct from old.status then
      if old.status in ('failed', 'rejected') and new.status in ('importing', 'rejected') then
        -- Retry after a failure, or a new decision on a rejected item (job must still wait).
        if job.status <> 'ready' then
          raise exception 'Việc nhập này đã đóng';
        end if;
        new.reviewed_by := auth.uid();
        new.reviewed_at := now();
        new.target_tour_id := case when new.status = 'importing' then old.target_tour_id end;
        new.target_program_id := null;
        new.target_student_program_id := null;
        if not (is_hotel and new.status = 'importing' and new.write_mode = 'fill_existing') then
          new.target_showroom_item_id := null;
        end if;
        new.published := false;
        new.verify_status := null;
        new.verification := null;
        new.error := null;
      elsif old.status = 'importing' and new.status in ('imported', 'failed') then
        -- Only the person who took the lock finishes it; anyone may release a lock older than 10 minutes.
        if old.reviewed_by is distinct from auth.uid()
           and not (new.status = 'failed' and old.updated_at < now() - interval '10 minutes') then
          raise exception 'Mục này đang được người khác nhập';
        end if;
        if new.status = 'imported' then
          if is_hotel then
            if not exists (select 1 from showroom_items where id = new.target_showroom_item_id and website_id = job.website_id and kind = 'HOTEL') then
              raise exception 'Thiếu khách sạn đã ghi (hoặc khách sạn không thuộc website này)';
            end if;
            if old.write_mode = 'fill_existing' and new.target_showroom_item_id is distinct from old.target_showroom_item_id then
              raise exception 'Không đổi khách sạn đang được điền';
            end if;
          elsif is_program then
            if not exists (select 1 from custom_tour_programs where id = new.target_program_id and website_id = job.website_id) then
              raise exception 'Thiếu chương trình đã tạo (hoặc chương trình không thuộc website này)';
            end if;
          elsif is_student then
            if not exists (select 1 from student_tour_programs where id = new.target_student_program_id and website_id = job.website_id) then
              raise exception 'Thiếu chương trình đã tạo (hoặc chương trình không thuộc website này)';
            end if;
          elsif not exists (select 1 from group_tours where id = new.target_tour_id and website_id = job.website_id) then
            raise exception 'Thiếu tour đã tạo (hoặc tour không thuộc website này)';
          end if;
        end if;
        new.reviewed_by := old.reviewed_by;
        new.reviewed_at := old.reviewed_at;
      else
        raise exception 'Không thể chuyển mục từ "%" sang "%"', old.status, new.status;
      end if;
    else
      if new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at then
        raise exception 'Không được tự ghi tên người duyệt';
      end if;
      if old.status = 'imported' then
        -- After the import only two things are written, once each, by the importer:
        -- "đã đăng" (tours) and the post-import check.
        if old.reviewed_by is distinct from auth.uid() then
          raise exception 'Chỉ người đã nhập mục này mới ghi kết quả đăng / kiểm tra';
        end if;
        if new.target_tour_id is distinct from old.target_tour_id or new.write_mode is distinct from old.write_mode
           or new.target_showroom_item_id is distinct from old.target_showroom_item_id
           or new.target_program_id is distinct from old.target_program_id
           or new.target_student_program_id is distinct from old.target_student_program_id
           or new.publish_requested is distinct from old.publish_requested
           or new.accepted_incomplete is distinct from old.accepted_incomplete
           or new.missing_items is distinct from old.missing_items
           or new.note is distinct from old.note or new.tour_name is distinct from old.tour_name then
          raise exception 'Mục đã nhập, không sửa quyết định được nữa';
        end if;
        if old.published and not new.published then
          raise exception 'Không bỏ dấu "đã đăng" ở đây; ẩn tour trong Admin → Tour ghép';
        end if;
        if old.verify_status is not null and (new.verify_status is distinct from old.verify_status or new.verification is distinct from old.verification) then
          raise exception 'Kết quả kiểm tra sau nhập đã ghi, không sửa được';
        end if;
      elsif old.status = 'importing' then
        if old.reviewed_by is distinct from auth.uid() then
          raise exception 'Mục này đang được người khác nhập';
        end if;
        if new.published or new.verify_status is not null then
          raise exception 'Mục chưa nhập xong';
        end if;
        -- The decision taken with the lock (publish, accepted missing parts) cannot be widened afterwards.
        if new.publish_requested is distinct from old.publish_requested or new.accepted_incomplete is distinct from old.accepted_incomplete
           or new.missing_items is distinct from old.missing_items or new.write_mode is distinct from old.write_mode
           or new.tour_name is distinct from old.tour_name or new.note is distinct from old.note
           or new.target_tour_id is distinct from old.target_tour_id
           or new.target_showroom_item_id is distinct from old.target_showroom_item_id
           or new.target_program_id is distinct from old.target_program_id
           or new.target_student_program_id is distinct from old.target_student_program_id then
          raise exception 'Không đổi quyết định khi đang nhập';
        end if;
      else
        raise exception 'Quyết định này đã đóng; bấm "Thử lại" hoặc quyết định lại';
      end if;
    end if;
  end if;

  -- A decision points only to its own kind of product.
  if new.target_program_id is not null and not is_program then
    raise exception 'Chỉ việc nhập chương trình mẫu mới trỏ tới chương trình mẫu';
  end if;
  if new.target_student_program_id is not null and not is_student then
    raise exception 'Chỉ việc nhập tour học sinh mới trỏ tới chương trình học sinh';
  end if;
  if is_program or is_student then
    if new.target_tour_id is not null or new.target_showroom_item_id is not null then
      raise exception 'Việc nhập chương trình mẫu không trỏ tới tour hay khách sạn';
    end if;
    if new.write_mode is not null and new.write_mode <> 'create_draft' then
      raise exception 'Chương trình mẫu chỉ nhập thành nháp mới';
    end if;
    -- Owner 29/12/2026: the AI only makes drafts; a person adds photos and presses "Đăng".
    if new.publish_requested or new.published or new.accepted_incomplete then
      raise exception 'Chương trình mẫu từ AI không đăng ngay; mở chương trình, thêm ảnh rồi bấm Đăng';
    end if;
  elsif is_hotel then
    if new.target_tour_id is not null then
      raise exception 'Việc nhập khách sạn không trỏ tới tour';
    end if;
    if new.write_mode is not null and new.write_mode not in ('create_draft', 'fill_existing') then
      raise exception 'Khách sạn chỉ nhập thành nháp mới hoặc điền vào khách sạn có sẵn';
    end if;
    if new.write_mode = 'fill_existing' and new.status = 'importing'
       and not exists (select 1 from showroom_items where id = new.target_showroom_item_id and website_id = job.website_id and kind = 'HOTEL') then
      raise exception 'Chọn khách sạn có sẵn để điền';
    end if;
    -- Owner 15/12/2026: photos and publishing are always done by a person in Admin → Khách sạn.
    if new.publish_requested or new.published or new.accepted_incomplete then
      raise exception 'Khách sạn từ AI không đăng ngay; mở khách sạn, chọn ảnh rồi bấm Đăng';
    end if;
  else
    if new.target_showroom_item_id is not null then
      raise exception 'Việc nhập tour không trỏ tới khách sạn';
    end if;
    if new.write_mode = 'fill_existing' then
      raise exception 'Cách ghi này chỉ dùng cho khách sạn';
    end if;
  end if;

  -- Rules for every new or renewed decision.
  if new.status = 'importing' and (tg_op = 'INSERT' or old.status <> 'importing') then
    if job.created_by = auth.uid() and not auth_has_permission('ai_import.self_approve') then
      raise exception 'Bạn đã tải file này lên nên không tự nhập được. Nhờ người duyệt khác.';
    end if;
    if new.publish_requested and not (auth_has_permission('ai_import.accept_incomplete') and auth_has_permission('group_tour.publish')) then
      raise exception 'Chỉ người được giao quyền "Chấp nhận thiếu, nhập và đăng" mới đăng ngay từ bản nháp AI';
    end if;
  end if;
  if new.published and (tg_op = 'INSERT' or not old.published) and not auth_has_permission('group_tour.publish') then
    raise exception 'Bạn chưa có quyền đăng tour';
  end if;
  return new;
end;
$$;
