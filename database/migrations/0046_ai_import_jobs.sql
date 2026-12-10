-- 0046_ai_import_jobs.sql
-- Purpose (AI Import MVP, tour ghép): one row = one batch of supplier files
-- (Word / PDF / poster / photo of a price table) that Claude reads into a
-- DRAFT. A person compares the draft with the original files and only then
-- imports it, always as a draft tour (owner decision 10/12/2026: the AI
-- never publishes). Publishing stays in Admin → Tour ghép (group_tour.publish).
--
-- Who writes what:
--   - staff with ai_import.run create the job (status 'queued');
--   - the server worker (service role, no auth.uid()) reads the files,
--     calls Claude and writes extraction / checks / tokens / cost;
--   - staff with ai_import.approve re-check, reject or import.
-- The trigger below stops signed-in users from editing what the AI and the
-- worker produced (extraction, tokens, cost, files) or faking the reviewer.
--
-- Original files live in Storage bucket media-private under ai-import/<job id>/
-- (uploaded by the server after the permission check).
--
-- Additive only; Admin → Nhập bằng AI shows "chưa bật" until this is applied.
--
-- Rollback (policies/0029 rollback first):
--   drop trigger if exists ai_import_jobs_guard on ai_import_jobs;
--   drop function if exists ai_import_jobs_guard();
--   drop table if exists ai_import_jobs;
--   -- files: delete objects under media-private/ai-import/ in Storage if wanted

create table if not exists ai_import_jobs (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  -- Only tour ghép in the MVP; later: deal, hotel, cruise, article...
  product_type text not null default 'group_tour' check (product_type in ('group_tour')),
  status text not null default 'queued' check (status in ('queued', 'processing', 'ready', 'failed', 'imported', 'rejected')),
  -- [{ name, size, mime, path }] — path inside bucket media-private.
  source_files jsonb not null default '[]' check (jsonb_typeof(source_files) = 'array'),
  -- { marketHint, staffNote, hiddenNames[], markup: { mode, amount | table } }
  options jsonb not null default '{}' check (jsonb_typeof(options) = 'object'),
  -- [{ name, kind, text }] text pulled out of the files (for checking the AI's quotes).
  source_texts jsonb,
  extraction jsonb,
  -- The reviewer's corrected copy of the extraction (null = not edited).
  reviewed_extraction jsonb,
  checks jsonb,
  model text,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  cost_usd numeric(10, 4) not null default 0 check (cost_usd >= 0),
  attempts integer not null default 0 check (attempts >= 0),
  error text check (error is null or char_length(error) <= 2000),
  created_by uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  reviewed_by uuid references user_profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text check (review_note is null or char_length(review_note) <= 2000),
  imported_tour_ids uuid[] not null default '{}'
);

create index if not exists ai_import_jobs_list_idx on ai_import_jobs(website_id, created_at desc);
create index if not exists ai_import_jobs_status_idx on ai_import_jobs(status, created_at);

create or replace function ai_import_jobs_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  -- The server worker (service role) has no auth.uid(): it may write anything.
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.status := 'queued';
    new.created_by := auth.uid();
    new.source_texts := null; new.extraction := null; new.reviewed_extraction := null; new.checks := null;
    new.model := null; new.input_tokens := 0; new.output_tokens := 0; new.cache_read_tokens := 0; new.cache_write_tokens := 0;
    new.cost_usd := 0; new.attempts := 0; new.error := null; new.started_at := null; new.finished_at := null;
    new.reviewed_by := null; new.reviewed_at := null; new.imported_tour_ids := '{}';
    return new;
  end if;

  -- What the AI and the worker produced cannot be changed by hand.
  if new.website_id is distinct from old.website_id
     or new.product_type is distinct from old.product_type
     or new.source_files is distinct from old.source_files
     or new.source_texts is distinct from old.source_texts
     or new.extraction is distinct from old.extraction
     or new.model is distinct from old.model
     or new.input_tokens is distinct from old.input_tokens
     or new.output_tokens is distinct from old.output_tokens
     or new.cache_read_tokens is distinct from old.cache_read_tokens
     or new.cache_write_tokens is distinct from old.cache_write_tokens
     or new.cost_usd is distinct from old.cost_usd
     or new.attempts is distinct from old.attempts
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at
     or new.started_at is distinct from old.started_at
     or new.finished_at is distinct from old.finished_at then
    raise exception 'Không được sửa kết quả AI hoặc thông tin file của việc nhập';
  end if;

  if new.status is distinct from old.status then
    if new.status = 'queued' and old.status in ('failed', 'ready', 'rejected') then
      -- Run again: approvers any job, uploaders only their own failed job.
      if not (auth_has_permission('ai_import.approve') or (old.status = 'failed' and old.created_by = auth.uid() and auth_has_permission('ai_import.run'))) then
        raise exception 'Bạn không có quyền chạy lại việc nhập này';
      end if;
      new.error := null;
    elsif new.status in ('imported', 'rejected') and old.status = 'ready' then
      if not auth_has_permission('ai_import.approve') then
        raise exception 'Chỉ người được giao quyền duyệt mới được nhập hoặc từ chối';
      end if;
      new.reviewed_by := auth.uid();
      new.reviewed_at := now();
    elsif new.status = 'ready' and old.status = 'rejected' then
      if not auth_has_permission('ai_import.approve') then
        raise exception 'Chỉ người duyệt mới được mở lại';
      end if;
      new.reviewed_by := null; new.reviewed_at := null;
    else
      raise exception 'Không thể chuyển việc nhập từ "%" sang "%"', old.status, new.status;
    end if;
  else
    -- Same status: only the reviewer edits options / corrections / note, and only while it waits for review.
    if new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Không được tự ghi tên người duyệt';
    end if;
    if new.imported_tour_ids is distinct from old.imported_tour_ids then
      raise exception 'Danh sách tour đã nhập chỉ ghi khi nhập';
    end if;
    if old.status not in ('ready', 'failed', 'queued') then
      raise exception 'Việc nhập đã đóng, không sửa được nữa';
    end if;
    if not auth_has_permission('ai_import.approve') then
      raise exception 'Chỉ người duyệt mới được sửa bản nháp';
    end if;
  end if;

  if new.imported_tour_ids is distinct from old.imported_tour_ids and new.status <> 'imported' then
    raise exception 'Danh sách tour đã nhập chỉ ghi khi nhập';
  end if;
  return new;
end;
$$;

drop trigger if exists ai_import_jobs_guard on ai_import_jobs;
create trigger ai_import_jobs_guard
  before insert or update on ai_import_jobs
  for each row execute function ai_import_jobs_guard();
