-- 0056_ai_marketing.sql
-- Purpose (AI Truyền thông, PR2, owner "làm PR 2" 20/12/2026): the data the
-- "Trợ lý truyền thông" needs before any AI runs (the AI itself is PR3).
--
--   ai_marketing_sources    websites the AI may search (owner-approved list).
--                           tier 'official' = may be used for numbers (dates,
--                           prices, visa rules); 'news' = only to learn that
--                           something happened, always cited.
--   ai_marketing_topics     standing topics ("visa Hàn Quốc mới", "đường bay
--                           từ Hải Phòng"…), each tied to a Minh Việt product
--                           area, a weekly target and the channels to fill.
--   ai_marketing_jobs       one row = one AI run (draft from a product or from
--                           news on a topic): what was asked, what came back,
--                           code checks, tokens, searches, cost, the article
--                           draft it produced. History and cost are kept.
--   ai_marketing_citations  every web page a news draft relied on (url, site,
--                           title, date), so a reviewer can open the source.
--   share_kit_posts         + scheduled_at (giờ hẹn đăng tay), + ai_job_id,
--                           + channel 'google_business', + content types
--                           'hotel' and 'cruise'.
--
-- Who writes what:
--   - staff with ai_marketing.manage edit sources and topics;
--   - staff with ai_marketing.run start a job (status 'queued') and later
--     link the draft article / archive the job;
--   - the server worker (service role, no auth.uid()) writes AI output,
--     checks, tokens, cost and citations.
-- The trigger below stops signed-in users from editing what the AI and the
-- worker produced. The AI never publishes: drafts go through the existing
-- Tin tức / Chia sẻ MXH approval (the author cannot approve their own post).
--
-- Additive only; the app shows "chưa bật" until this is applied.
--
-- Rollback (policies/0037 rollback first):
--   drop trigger if exists share_kit_posts_ai_guard on share_kit_posts;
--   drop function if exists share_kit_posts_ai_guard();
--   alter table share_kit_posts drop column if exists ai_job_id, drop column if exists scheduled_at;
--   -- only if no row uses the new values:
--   alter table share_kit_posts drop constraint if exists share_kit_posts_channel_check,
--     add constraint share_kit_posts_channel_check check (channel in ('facebook', 'zalo', 'tiktok'));
--   alter table share_kit_posts drop constraint if exists share_kit_posts_content_type_check,
--     add constraint share_kit_posts_content_type_check check (content_type in ('article', 'group_tour', 'deal'));
--   drop table if exists ai_marketing_citations;
--   drop trigger if exists ai_marketing_jobs_guard on ai_marketing_jobs;
--   drop function if exists ai_marketing_jobs_guard();
--   drop table if exists ai_marketing_jobs;
--   drop trigger if exists ai_marketing_topics_touch on ai_marketing_topics;
--   drop trigger if exists ai_marketing_sources_touch on ai_marketing_sources;
--   drop function if exists ai_marketing_touch();
--   drop table if exists ai_marketing_topics;
--   drop table if exists ai_marketing_sources;

-- ---------------------------------------------------------------------------
-- Sources
create table if not exists ai_marketing_sources (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  -- Bare host name, lower case, no scheme / path: "japan.travel".
  domain text not null check (
    char_length(domain) between 3 and 120
    and domain ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
  ),
  name text not null check (char_length(name) between 1 and 120),
  tier text not null default 'news' check (tier in ('official', 'news')),
  note text check (note is null or char_length(note) <= 500),
  is_active boolean not null default true,
  created_by uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid references user_profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (website_id, domain)
);

-- ---------------------------------------------------------------------------
-- Topics
create table if not exists ai_marketing_topics (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  -- What to look for and what angle to take; given to the AI as-is.
  brief text not null default '' check (char_length(brief) <= 2000),
  product_area text not null check (product_area in ('group_tour', 'visa', 'flight', 'hotel', 'cruise', 'mice', 'ticket', 'hai_phong', 'general')),
  -- Optional page of Minh Việt the drafts should point to, e.g. /visa.
  link_path text check (link_path is null or (link_path ~ '^/[^\s]*$' and char_length(link_path) <= 300)),
  posts_per_week smallint not null default 1 check (posts_per_week between 0 and 20),
  channels text[] not null default '{web,facebook}' check (
    cardinality(channels) between 1 and 5
    and channels <@ array['web', 'facebook', 'zalo', 'tiktok', 'google_business']
  ),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by uuid references user_profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists ai_marketing_topics_list_idx on ai_marketing_topics(website_id, is_active, sort_order);

create or replace function ai_marketing_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
    new.website_id := old.website_id;
  end if;
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists ai_marketing_sources_touch on ai_marketing_sources;
create trigger ai_marketing_sources_touch
  before insert or update on ai_marketing_sources
  for each row execute function ai_marketing_touch();

drop trigger if exists ai_marketing_topics_touch on ai_marketing_topics;
create trigger ai_marketing_topics_touch
  before insert or update on ai_marketing_topics
  for each row execute function ai_marketing_touch();

-- ---------------------------------------------------------------------------
-- Jobs
create table if not exists ai_marketing_jobs (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  -- 'product': draft from an approved Minh Việt page; 'news': search the
  -- approved sources on a topic, then draft with citations.
  kind text not null check (kind in ('product', 'news')),
  topic_id uuid references ai_marketing_topics(id) on delete set null,
  source_type text check (source_type is null or source_type in ('article', 'group_tour', 'deal', 'hotel', 'cruise')),
  source_ref text check (source_ref is null or char_length(source_ref) between 1 and 200),
  channels text[] not null default '{web}' check (
    cardinality(channels) between 1 and 5
    and channels <@ array['web', 'facebook', 'zalo', 'tiktok', 'google_business']
  ),
  angle text check (angle is null or char_length(angle) <= 300),
  utm_campaign text check (utm_campaign is null or utm_campaign ~ '^[a-z0-9][a-z0-9_-]{0,79}$'),
  status text not null default 'queued' check (status in ('queued', 'processing', 'ready', 'failed', 'done', 'archived')),
  -- { article: { title, excerpt, body, faq[] }, posts: { facebook, zalo, ... }, imageIds[] }
  result jsonb check (result is null or jsonb_typeof(result) = 'object'),
  -- [{ level: 'error' | 'warn', code, message }]
  checks jsonb check (checks is null or jsonb_typeof(checks) = 'array'),
  model text check (model is null or char_length(model) <= 80),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  search_count integer not null default 0 check (search_count >= 0),
  cost_usd numeric(10, 4) not null default 0 check (cost_usd >= 0),
  attempts integer not null default 0 check (attempts >= 0),
  error text check (error is null or char_length(error) <= 2000),
  -- The Tin tức draft made from this job (staff save it; the AI never publishes).
  article_id uuid references content_articles(id) on delete set null,
  created_by uuid references user_profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  check (kind = 'news' or (source_type is not null and source_ref is not null))
);

create index if not exists ai_marketing_jobs_list_idx on ai_marketing_jobs(website_id, created_at desc);
create index if not exists ai_marketing_jobs_status_idx on ai_marketing_jobs(status, created_at);
-- Monthly spend (budget cap) is summed by created_at.
create index if not exists ai_marketing_jobs_cost_idx on ai_marketing_jobs(website_id, created_at) where cost_usd > 0;

create or replace function ai_marketing_jobs_guard()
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
    new.created_at := now();
    new.result := null; new.checks := null; new.model := null;
    new.input_tokens := 0; new.output_tokens := 0; new.cache_read_tokens := 0; new.cache_write_tokens := 0;
    new.search_count := 0; new.cost_usd := 0; new.attempts := 0; new.error := null;
    new.started_at := null; new.finished_at := null; new.article_id := null;
    return new;
  end if;

  -- What was asked, what the AI produced and what it cost cannot be changed by hand.
  if new.website_id is distinct from old.website_id
     or new.kind is distinct from old.kind
     or new.topic_id is distinct from old.topic_id
     or new.source_type is distinct from old.source_type
     or new.source_ref is distinct from old.source_ref
     or new.channels is distinct from old.channels
     or new.angle is distinct from old.angle
     or new.utm_campaign is distinct from old.utm_campaign
     or new.result is distinct from old.result
     or new.checks is distinct from old.checks
     or new.model is distinct from old.model
     or new.input_tokens is distinct from old.input_tokens
     or new.output_tokens is distinct from old.output_tokens
     or new.cache_read_tokens is distinct from old.cache_read_tokens
     or new.cache_write_tokens is distinct from old.cache_write_tokens
     or new.search_count is distinct from old.search_count
     or new.cost_usd is distinct from old.cost_usd
     or new.attempts is distinct from old.attempts
     or new.created_by is distinct from old.created_by
     or new.created_at is distinct from old.created_at
     or new.started_at is distinct from old.started_at
     or new.finished_at is distinct from old.finished_at then
    raise exception 'Không được sửa yêu cầu, kết quả AI hoặc chi phí của lần chạy này';
  end if;

  if new.error is distinct from old.error and not (new.status = 'queued' and new.error is null) then
    raise exception 'Không được sửa lỗi ghi nhận của lần chạy này';
  end if;

  if new.article_id is distinct from old.article_id then
    if old.article_id is not null or old.status not in ('ready', 'done') then
      raise exception 'Chỉ gắn bài nháp cho lần chạy đã có kết quả, và chỉ gắn một lần';
    end if;
    if not exists (select 1 from content_articles a where a.id = new.article_id and a.website_id = new.website_id) then
      raise exception 'Bài nháp không thuộc website này';
    end if;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'queued' and old.status = 'failed' then
      -- Run again: the person who asked, or a source/topic manager.
      if not (old.created_by = auth.uid() or auth_has_permission('ai_marketing.manage')) then
        raise exception 'Bạn không có quyền chạy lại lần này';
      end if;
      new.error := null;
    elsif new.status = 'done' and old.status = 'ready' then
      null;
    elsif new.status = 'archived' and old.status in ('ready', 'failed', 'done') then
      null;
    else
      raise exception 'Không chuyển được trạng thái % sang %', old.status, new.status;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists ai_marketing_jobs_guard on ai_marketing_jobs;
create trigger ai_marketing_jobs_guard
  before insert or update on ai_marketing_jobs
  for each row execute function ai_marketing_jobs_guard();

-- ---------------------------------------------------------------------------
-- Citations (written by the server worker only)
create table if not exists ai_marketing_citations (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  job_id uuid not null references ai_marketing_jobs(id) on delete cascade,
  source_id uuid references ai_marketing_sources(id) on delete set null,
  url text not null check (url ~ '^https://' and char_length(url) <= 1000),
  domain text not null check (char_length(domain) between 3 and 120),
  title text check (title is null or char_length(title) <= 400),
  published_on date,
  -- Short passage the draft relied on, only for the reviewer to check (never shown on the web).
  excerpt text check (excerpt is null or char_length(excerpt) <= 800),
  -- 'official' when the domain was an official source at the time of the run.
  tier text not null default 'news' check (tier in ('official', 'news')),
  created_at timestamptz not null default now()
);

create index if not exists ai_marketing_citations_job_idx on ai_marketing_citations(job_id);

-- ---------------------------------------------------------------------------
-- Share Kit: hẹn giờ đăng tay, link to the AI job, Google Business, hotel / cruise
alter table share_kit_posts add column if not exists scheduled_at timestamptz;
alter table share_kit_posts add column if not exists ai_job_id uuid references ai_marketing_jobs(id) on delete set null;

alter table share_kit_posts drop constraint if exists share_kit_posts_channel_check;
alter table share_kit_posts add constraint share_kit_posts_channel_check
  check (channel in ('facebook', 'zalo', 'tiktok', 'google_business'));
alter table share_kit_posts drop constraint if exists share_kit_posts_content_type_check;
alter table share_kit_posts add constraint share_kit_posts_content_type_check
  check (content_type in ('article', 'group_tour', 'deal', 'hotel', 'cruise'));

create index if not exists share_kit_posts_scheduled_idx on share_kit_posts(website_id, scheduled_at) where scheduled_at is not null;

-- Separate from share_kit_posts_guard (migration 0040) so that function is untouched.
create or replace function share_kit_posts_ai_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.ai_job_id is not null and not exists (
      select 1 from ai_marketing_jobs j where j.id = new.ai_job_id and j.website_id = new.website_id
    ) then
      raise exception 'Lần chạy AI không thuộc website này';
    end if;
    return new;
  end if;

  if new.ai_job_id is distinct from old.ai_job_id and auth.uid() is not null then
    raise exception 'Không được đổi lần chạy AI của bài chia sẻ';
  end if;
  if new.scheduled_at is distinct from old.scheduled_at and old.status in ('shared', 'archived') then
    raise exception 'Bài đã đăng hoặc đã lưu trữ thì không hẹn giờ lại được';
  end if;
  return new;
end;
$$;

drop trigger if exists share_kit_posts_ai_guard on share_kit_posts;
create trigger share_kit_posts_ai_guard
  before insert or update on share_kit_posts
  for each row execute function share_kit_posts_ai_guard();
