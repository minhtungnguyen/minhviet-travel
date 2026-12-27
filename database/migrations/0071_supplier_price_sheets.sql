-- 0071_supplier_price_sheets.sql
-- Purpose (Nhắc lịch và giá nhà cung cấp, owner 27/12/2026):
--   1. supplier_price_sheets: link bảng tổng hợp (Google Sheet hoặc Excel
--      trên SharePoint) của nhà cung cấp theo từng mảng, và kết quả đọc gần nhất (chương trình, ngày khởi
--      hành, giá bán lẻ, Com, link Word). Giá vốn = giá bán trừ Com, tính khi
--      hiện, không lưu riêng.
--   2. supplier_price_sheet_changes: mỗi lần bảng đổi là một dòng. notified_at
--      trống = chưa báo được lên Telegram, lượt sau báo lại.
--   3. supplier_schedule_reminders: đã nhắc hết lịch những gì, để không nhắc
--      lặp. Chỉ máy chủ đọc và ghi.
-- Hệ thống chỉ ĐỌC bảng của nhà cung cấp, không sửa tour hay giá trên web.
--
-- Additive only. RLS + guards in policies/0051. Không có quyền mới, không seed.
--
-- Rollback (cũng gỡ luôn chính sách và trigger):
--   drop table if exists supplier_schedule_reminders;
--   drop table if exists supplier_price_sheet_changes;
--   drop table if exists supplier_price_sheets;
--   drop function if exists supplier_price_sheets_guard();
--   delete from setting_definitions where key = 'telegram.supplier_group';

create table if not exists supplier_price_sheets (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete restrict,
  category_key text not null,
  label text check (label is null or length(label) <= 120),
  -- Google Sheet: mã trong link. Excel trên SharePoint: link chia sẻ, bỏ phần sau dấu ?.
  sheet_id text not null check (
    sheet_id ~ '^[A-Za-z0-9_-]{20,100}$'
    or (length(sheet_id) <= 400 and sheet_id ~ '^https://[a-z0-9-]+\.sharepoint\.com/:x:/[A-Za-z0-9_/%.-]{10,}$')
  ),
  -- Một file nhiều tab (mỗi khu vực một tab): các tab đọc được lần gần nhất, và
  -- các tab nhân viên bỏ theo dõi. Tab mới của nhà cung cấp tự được theo dõi.
  tabs text[] not null default '{}' check (cardinality(tabs) <= 200),
  skipped_tabs text[] not null default '{}' check (cardinality(skipped_tabs) <= 100),
  enabled boolean not null default true,
  -- Nhắc trước ngày khởi hành cuối N ngày; lần cuối luôn là 15 ngày.
  remind_days smallint not null default 45 check (remind_days between 16 and 180),
  -- Lần đọc được gần nhất: SheetProgram[] của lib/supplier-sheets/model.ts.
  programs jsonb check (programs is null or jsonb_typeof(programs) = 'array'),
  checked_at timestamptz,
  changed_at timestamptz,
  error text check (error is null or length(error) <= 500),
  alerted_at timestamptz,
  created_by uuid references auth.users(id),
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, sheet_id),
  foreign key (website_id, category_key) references supplier_categories(website_id, key) on update restrict on delete restrict
);
drop trigger if exists supplier_price_sheets_set_updated_at on supplier_price_sheets;
create trigger supplier_price_sheets_set_updated_at before update on supplier_price_sheets
  for each row execute function set_updated_at();

create table if not exists supplier_price_sheet_changes (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  price_sheet_id uuid not null references supplier_price_sheets(id) on delete cascade,
  found_at timestamptz not null default now(),
  -- ProgramChange[] của lib/supplier-sheets/model.ts.
  changes jsonb not null check (jsonb_typeof(changes) = 'array'),
  notified_at timestamptz
);
create index if not exists supplier_price_sheet_changes_sheet_idx on supplier_price_sheet_changes(price_sheet_id, found_at desc);

create table if not exists supplier_schedule_reminders (
  website_id uuid not null references websites(id) on delete cascade,
  -- 'tour:<id>' (tour ghép trên web) hoặc 'sheet:<id>:<chương trình>'.
  item_key text not null check (length(item_key) <= 600),
  last_date date not null,
  -- 45 (hoặc số ngày đã chọn), 15, 0 = đã hết lịch.
  days smallint not null,
  sent_at timestamptz not null default now(),
  primary key (website_id, item_key, last_date, days)
);
