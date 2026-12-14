-- 0051_ai_import_items_events.sql
-- Purpose (AI Import R2, owner decisions 14/12/2026): decide tour by tour
-- instead of the whole file at once, and keep a step log.
--
--   ai_import_items  = one DECISION per tour of a job (ai_import_jobs stays the
--                      batch: files, AI result, code checks). A tour with no
--                      row still waits for review. unique (job_id, item_index)
--                      makes "Nhập" idempotent: a second click (or a second
--                      person) cannot create the tour twice.
--   ai_import_events = append-only step log (upload, AI read, checks, review,
--                      import, publish, verify...). Nobody edits or deletes it.
--
-- Owner rules enforced here (the app checks them too):
--   - the person who uploaded the files cannot import them himself, unless
--     his role holds ai_import.self_approve (SUPER_ADMIN, CEO);
--   - "Chấp nhận thiếu, nhập và đăng" (publish although the supplier file
--     lacks data) needs ai_import.accept_incomplete AND group_tour.publish,
--     and records who accepted and what was missing;
--   - a rejected tour always says why.
-- Wrong / leaked data (price or date not in the file, supplier phone, email,
-- name, "giá net", "hoa hồng") is refused by the app before a row is written.
--
-- Additive only. Requires 0046 (ai_import_jobs) and the group_tours table.
-- Run policies/0033 and seeds/0051 right after this file.
--
-- Rollback (policies/0033 rollback first):
--   drop trigger if exists ai_import_jobs_items_guard on ai_import_jobs;
--   drop function if exists ai_import_jobs_items_guard();
--   drop trigger if exists ai_import_events_guard on ai_import_events;
--   drop function if exists ai_import_events_guard();
--   drop trigger if exists ai_import_items_guard on ai_import_items;
--   drop function if exists ai_import_items_guard();
--   drop table if exists ai_import_events;
--   drop table if exists ai_import_items;

-- ---------------------------------------------------------------------------
-- 1) One decision per tour

create table if not exists ai_import_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references ai_import_jobs(id) on delete cascade,
  website_id uuid not null references websites(id) on delete cascade,
  -- Position of the tour in ai_import_jobs.checks->'rawTours' (0 = first).
  item_index integer not null check (item_index >= 0 and item_index < 200),
  tour_name text not null default '' check (char_length(tour_name) <= 300),
  -- importing = locked while the server writes the tour; failed can be retried.
  status text not null check (status in ('importing', 'imported', 'failed', 'rejected')),
  -- How the tour was written: new draft, update of a draft with the same
  -- code/slug, or a new draft next to a tour that is already on the website.
  write_mode text check (write_mode is null or write_mode in ('create_draft', 'update_draft', 'draft_beside_published')),
  target_tour_id uuid references group_tours(id) on delete set null,
  -- "Nhập và đăng": publish right after the import (top role only).
  publish_requested boolean not null default false,
  published boolean not null default false,
  -- "Chấp nhận thiếu": what was missing when the top role accepted it.
  accepted_incomplete boolean not null default false,
  missing_items jsonb not null default '[]' check (jsonb_typeof(missing_items) = 'array' and jsonb_array_length(missing_items) <= 60),
  -- Post-import check: the saved tour read back and compared with the approved draft.
  verify_status text check (verify_status is null or verify_status in ('ok', 'mismatch')),
  verification jsonb check (verification is null or jsonb_typeof(verification) = 'object'),
  note text check (note is null or char_length(note) <= 2000),
  error text check (error is null or char_length(error) <= 2000),
  reviewed_by uuid references user_profiles(id) on delete set null default auth.uid(),
  reviewed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (job_id, item_index),
  check (not accepted_incomplete or (publish_requested and jsonb_array_length(missing_items) > 0)),
  check (not published or (publish_requested and status = 'imported')),
  check (status <> 'rejected' or char_length(btrim(coalesce(note, ''))) >= 5)
);

create index if not exists ai_import_items_job_idx on ai_import_items(job_id, item_index);
create index if not exists ai_import_items_target_idx on ai_import_items(target_tour_id) where target_tour_id is not null;

create or replace function ai_import_items_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  job record;
  tour_count integer;
begin
  new.updated_at := now();
  -- Server maintenance (service role, no auth.uid()) may write anything.
  if auth.uid() is null then
    return new;
  end if;

  select id, website_id, status, created_by, checks into job from ai_import_jobs where id = new.job_id;
  if job.id is null then
    raise exception 'Không tìm thấy việc nhập';
  end if;

  if tg_op = 'INSERT' then
    if not auth_has_permission('ai_import.approve') then
      raise exception 'Chỉ người được giao quyền duyệt mới quyết định từng tour';
    end if;
    if job.status <> 'ready' then
      raise exception 'Việc nhập này không còn chờ duyệt';
    end if;
    new.website_id := job.website_id;
    tour_count := coalesce(jsonb_array_length(case when jsonb_typeof(job.checks -> 'rawTours') = 'array' then job.checks -> 'rawTours' end), 0);
    if new.item_index >= tour_count then
      raise exception 'Không có tour số % trong bản nháp', new.item_index + 1;
    end if;
    if new.status not in ('importing', 'rejected') then
      raise exception 'Tour mới chỉ có thể "đang nhập" hoặc "từ chối"';
    end if;
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
    new.created_at := now();
    new.target_tour_id := null;
    new.published := false;
    new.verify_status := null;
    new.verification := null;
    new.error := null;
  else
    -- The tour or the reviewer's profile was deleted (FK on delete set null): nothing else
    -- changes, let it through (only when the referenced row is really gone).
    if (to_jsonb(new) - 'target_tour_id' - 'reviewed_by' - 'updated_at') = (to_jsonb(old) - 'target_tour_id' - 'reviewed_by' - 'updated_at')
       and (new.target_tour_id is not distinct from old.target_tour_id
            or (new.target_tour_id is null and not exists (select 1 from group_tours where id = old.target_tour_id)))
       and (new.reviewed_by is not distinct from old.reviewed_by
            or (new.reviewed_by is null and not exists (select 1 from user_profiles where id = old.reviewed_by))) then
      return new;
    end if;
    if new.id is distinct from old.id or new.job_id is distinct from old.job_id
       or new.website_id is distinct from old.website_id or new.item_index is distinct from old.item_index
       or new.created_at is distinct from old.created_at then
      raise exception 'Không được đổi tour của quyết định này';
    end if;
    if not auth_has_permission('ai_import.approve') then
      raise exception 'Chỉ người được giao quyền duyệt mới quyết định từng tour';
    end if;

    if new.status is distinct from old.status then
      if old.status in ('failed', 'rejected') and new.status in ('importing', 'rejected') then
        -- Retry after a failure, or a new decision on a rejected tour (job must still wait).
        if job.status <> 'ready' then
          raise exception 'Việc nhập này đã đóng';
        end if;
        new.reviewed_by := auth.uid();
        new.reviewed_at := now();
        new.target_tour_id := case when new.status = 'importing' then old.target_tour_id end;
        new.published := false;
        new.verify_status := null;
        new.verification := null;
        new.error := null;
      elsif old.status = 'importing' and new.status in ('imported', 'failed') then
        -- Only the person who took the lock finishes it; anyone may release a lock older than 10 minutes.
        if old.reviewed_by is distinct from auth.uid()
           and not (new.status = 'failed' and old.updated_at < now() - interval '10 minutes') then
          raise exception 'Tour này đang được người khác nhập';
        end if;
        if new.status = 'imported' and not exists (select 1 from group_tours where id = new.target_tour_id and website_id = job.website_id) then
          raise exception 'Thiếu tour đã tạo (hoặc tour không thuộc website này)';
        end if;
        new.reviewed_by := old.reviewed_by;
        new.reviewed_at := old.reviewed_at;
      else
        raise exception 'Không thể chuyển tour từ "%" sang "%"', old.status, new.status;
      end if;
    else
      if new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at then
        raise exception 'Không được tự ghi tên người duyệt';
      end if;
      if old.status = 'imported' then
        -- After the import only two things are written, once each, by the importer:
        -- "đã đăng" and the post-import check.
        if old.reviewed_by is distinct from auth.uid() then
          raise exception 'Chỉ người đã nhập tour này mới ghi kết quả đăng / kiểm tra';
        end if;
        if new.target_tour_id is distinct from old.target_tour_id or new.write_mode is distinct from old.write_mode
           or new.publish_requested is distinct from old.publish_requested
           or new.accepted_incomplete is distinct from old.accepted_incomplete
           or new.missing_items is distinct from old.missing_items
           or new.note is distinct from old.note or new.tour_name is distinct from old.tour_name then
          raise exception 'Tour đã nhập, không sửa quyết định được nữa';
        end if;
        if old.published and not new.published then
          raise exception 'Không bỏ dấu "đã đăng" ở đây; ẩn tour trong Admin → Tour ghép';
        end if;
        if old.verify_status is not null and (new.verify_status is distinct from old.verify_status or new.verification is distinct from old.verification) then
          raise exception 'Kết quả kiểm tra sau nhập đã ghi, không sửa được';
        end if;
      elsif old.status = 'importing' then
        if old.reviewed_by is distinct from auth.uid() then
          raise exception 'Tour này đang được người khác nhập';
        end if;
        if new.published or new.verify_status is not null then
          raise exception 'Tour chưa nhập xong';
        end if;
        -- The decision taken with the lock (publish, accepted missing parts) cannot be widened afterwards.
        if new.publish_requested is distinct from old.publish_requested or new.accepted_incomplete is distinct from old.accepted_incomplete
           or new.missing_items is distinct from old.missing_items or new.write_mode is distinct from old.write_mode
           or new.tour_name is distinct from old.tour_name or new.note is distinct from old.note
           or new.target_tour_id is distinct from old.target_tour_id then
          raise exception 'Không đổi quyết định khi tour đang nhập';
        end if;
      else
        raise exception 'Quyết định này đã đóng; bấm "Thử lại" hoặc quyết định lại';
      end if;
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

drop trigger if exists ai_import_items_guard on ai_import_items;
create trigger ai_import_items_guard
  before insert or update on ai_import_items
  for each row execute function ai_import_items_guard();

-- ---------------------------------------------------------------------------
-- 2) Step log (append-only)

create table if not exists ai_import_events (
  id bigint generated always as identity primary key,
  job_id uuid not null references ai_import_jobs(id) on delete cascade,
  item_index integer check (item_index is null or (item_index >= 0 and item_index < 200)),
  step text not null check (step in (
    'upload', 'read', 'checks', 'review', 'rerun', 'import', 'accept_incomplete', 'publish', 'reject', 'verify', 'close'
  )),
  outcome text not null check (outcome in ('ok', 'warning', 'failed')),
  -- Short facts only (counts, codes, tour id). Never keys, stack traces or customer data.
  detail jsonb not null default '{}' check (jsonb_typeof(detail) = 'object' and octet_length(detail::text) <= 8000),
  cost_usd numeric(10, 4) check (cost_usd is null or cost_usd >= 0),
  actor_id uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create index if not exists ai_import_events_job_idx on ai_import_events(job_id, created_at);

create or replace function ai_import_events_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' then
    -- Only the FK clean-up when a staff profile is deleted (actor_id on delete set null).
    if new.actor_id is null and old.actor_id is not null
       and (to_jsonb(new) - 'actor_id') = (to_jsonb(old) - 'actor_id')
       and not exists (select 1 from user_profiles where id = old.actor_id) then
      return new;
    end if;
    raise exception 'Nhật ký các bước không sửa được';
  end if;
  if tg_op = 'DELETE' then
    -- Only the job's own deletion (service role, cascade) removes its log.
    if auth.uid() is not null then
      raise exception 'Nhật ký các bước không xóa được';
    end if;
    return old;
  end if;
  if auth.uid() is not null then
    new.actor_id := auth.uid();
    new.created_at := now();
    new.cost_usd := null; -- cost is written by the server worker only
  end if;
  return new;
end;
$$;

drop trigger if exists ai_import_events_guard on ai_import_events;
create trigger ai_import_events_guard
  before insert or update or delete on ai_import_events
  for each row execute function ai_import_events_guard();

-- ---------------------------------------------------------------------------
-- 3) Jobs that already have tour decisions

create or replace function ai_import_jobs_items_guard()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  decided integer;
  open_items integer;
  tour_count integer;
begin
  if auth.uid() is null or not exists (select 1 from ai_import_items where job_id = old.id) then
    return new;
  end if;
  -- Reading the files again would renumber the tours under decisions already taken.
  if new.status = 'queued' and old.status is distinct from 'queued' then
    raise exception 'Việc này đã có tour được quyết định, không cho AI đọc lại. Hãy tải file lên thành việc mới.';
  end if;
  tour_count := coalesce(jsonb_array_length(case when jsonb_typeof(old.checks -> 'rawTours') = 'array' then old.checks -> 'rawTours' end), 0);
  if coalesce(jsonb_array_length(case when jsonb_typeof(new.checks -> 'rawTours') = 'array' then new.checks -> 'rawTours' end), 0) <> tour_count then
    raise exception 'Bản sửa phải giữ đủ % tour theo đúng thứ tự (đã có tour được quyết định)', tour_count;
  end if;
  -- A tour already imported (or being imported) keeps its place and content in the draft.
  if exists (
    select 1 from ai_import_items i
    where i.job_id = old.id and i.status in ('importing', 'imported')
      and (new.checks -> 'rawTours' -> i.item_index) is distinct from (old.checks -> 'rawTours' -> i.item_index)
  ) then
    raise exception 'Không sửa hoặc đổi chỗ tour đã nhập; chỉ sửa các tour chưa nhập';
  end if;
  if new.status in ('imported', 'rejected') and old.status = 'ready' then
    select count(*) filter (where status in ('imported', 'rejected')), count(*) filter (where status in ('importing', 'failed'))
      into decided, open_items
      from ai_import_items where job_id = old.id;
    if open_items > 0 or decided < tour_count then
      raise exception 'Còn tour chưa quyết định xong, chưa đóng việc nhập được';
    end if;
    if new.status = 'imported' and not exists (select 1 from ai_import_items where job_id = old.id and status = 'imported') then
      raise exception 'Không có tour nào được nhập';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ai_import_jobs_items_guard on ai_import_jobs;
create trigger ai_import_jobs_items_guard
  before update on ai_import_jobs
  for each row execute function ai_import_jobs_items_guard();
