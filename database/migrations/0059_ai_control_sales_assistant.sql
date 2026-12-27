-- 0059_ai_control_sales_assistant.sql
-- Purpose (AI Hub, owner "Trả lời nhanh, kèm nút dừng AI" 23/12/2026):
--
--   ai_switches             on/off per AI, plus one row 'all' = "Dừng tất cả AI".
--                           No row = on. Read by the server before every Claude call.
--   ai_runs                 shared run log for every AI built from now on: who
--                           started it, product, tokens, cost, state. Nhập bằng AI
--                           and Trợ lý truyền thông keep their own job tables; the
--                           control room reads both kinds side by side.
--   sales_assist_requests   Trợ lý bán hàng: one customer question, what the AI
--                           understood, the options found, the draft, what staff
--                           sent and when. Phone numbers and emails are masked by
--                           the server BEFORE the text is stored or sent to Claude.
--
-- Who writes what: the server (service role) writes runs, needs, options and
-- drafts. Signed-in staff may only change the columns granted in policies/0042
-- (what they sent, when, whether the draft was usable). The AI never sends.
--
-- Additive only. The app runs without it: switches count as "on" and the
-- Trợ lý bán hàng page says "chưa bật".
--
-- Rollback (policies/0042 rollback first):
--   drop table if exists sales_assist_requests;
--   drop table if exists ai_runs;
--   drop trigger if exists ai_switches_touch on ai_switches;
--   drop function if exists ai_switches_touch();
--   drop table if exists ai_switches;

create table if not exists ai_switches (
  website_id uuid not null references websites(id) on delete cascade,
  -- Key in lib/ai-hub/registry.ts, or 'all'.
  worker_key text not null check (worker_key ~ '^[a-z][a-z0-9-]{1,39}$'),
  is_on boolean not null,
  reason text check (reason is null or char_length(reason) <= 300),
  updated_by uuid references user_profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (website_id, worker_key)
);

create or replace function ai_switches_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_by := auth.uid();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists ai_switches_touch on ai_switches;
create trigger ai_switches_touch
  before insert or update on ai_switches
  for each row execute function ai_switches_touch();

create table if not exists ai_runs (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  worker_key text not null check (worker_key ~ '^[a-z][a-z0-9-]{1,39}$'),
  product_area text check (product_area is null or product_area in ('group_tour', 'visa', 'flight', 'hotel', 'cruise', 'mice', 'ticket', 'hai_phong', 'general')),
  -- waiting = a person must decide; used = decided and in use; closed = nothing left to do.
  status text not null default 'running' check (status in ('running', 'waiting', 'used', 'closed', 'failed')),
  is_auto boolean not null default false,
  -- Short and never a customer's name, phone or words.
  title text not null default '' check (char_length(title) <= 200),
  model text check (model is null or char_length(model) <= 80),
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  cache_read_tokens integer not null default 0 check (cache_read_tokens >= 0),
  cache_write_tokens integer not null default 0 check (cache_write_tokens >= 0),
  cost_usd numeric(10, 4) not null default 0 check (cost_usd >= 0),
  error text check (error is null or char_length(error) <= 2000),
  created_by uuid references user_profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists ai_runs_list_idx on ai_runs(website_id, worker_key, created_at desc);

create table if not exists sales_assist_requests (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  run_id uuid references ai_runs(id) on delete set null,
  lead_id uuid references form_submissions(id) on delete set null,
  channel text not null default 'zalo' check (channel in ('zalo', 'phone', 'facebook', 'email', 'web', 'other')),
  -- Masked text (no phone, email or ID number).
  customer_text text not null check (char_length(customer_text) between 1 and 6000),
  need jsonb check (need is null or jsonb_typeof(need) = 'object'),
  -- { picks: [...], others: [...], opening, closing }: prices and dates as they were on the web then.
  suggestion jsonb check (suggestion is null or jsonb_typeof(suggestion) = 'object'),
  -- When the customer's message arrived: response time = sent_at - received_at.
  received_at timestamptz not null default now(),
  final_message text check (final_message is null or char_length(final_message) <= 8000),
  sent_at timestamptz,
  sent_channel text check (sent_channel is null or sent_channel in ('zalo', 'phone', 'facebook', 'email', 'other')),
  rating text check (rating is null or rating in ('good', 'edited', 'bad')),
  created_by uuid references user_profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists sales_assist_requests_list_idx on sales_assist_requests(website_id, created_at desc);
create index if not exists sales_assist_requests_lead_idx on sales_assist_requests(lead_id) where lead_id is not null;
create index if not exists sales_assist_requests_run_idx on sales_assist_requests(run_id) where run_id is not null;

alter table ai_switches enable row level security;
alter table ai_runs enable row level security;
alter table sales_assist_requests enable row level security;
