-- 0084_supplier_seat_requests.sql
-- Purpose (Danh sách chữ của nhà cung cấp và "Liên hệ để biết chỗ", owner 31/12/2026):
--   1. supplier_price_sheets.source_type: SHEET (bảng Google Sheet, Excel) hoặc
--      DOC (danh sách chữ trong Google Tài liệu). Mã trong link giống hệt nhau
--      nên phải ghi loại riêng.
--   2. suppliers.ask_seats: nhà cung cấp không cho xem số chỗ, mỗi lần bán phải
--      hỏi. Ngày nào bảng của họ không ghi chỗ thì web hiện "Liên hệ để biết chỗ".
--   3. supplier_seat_requests: mỗi lần cần hỏi chỗ một ngày khởi hành, và kết quả.
--      Còn chỗ có hiệu lực 24 giờ rồi web tự về "Liên hệ để biết chỗ".
-- Không lưu tên, số điện thoại khách (chỉ mã yêu cầu tư vấn) và không lưu Com ở đây.
--
-- Additive only. Cần 0072. RLS, trigger và hàm công khai trong policies/0058.
-- Không quyền mới, không seed.
--
-- Rollback (chạy phần Rollback của policies/0058 trước):
--   drop table if exists supplier_seat_requests;
--   alter table suppliers drop column if exists ask_seats;
--   alter table supplier_price_sheets drop column if exists source_type;

alter table supplier_price_sheets add column if not exists source_type text not null default 'SHEET'
  check (source_type in ('SHEET', 'DOC'));

alter table suppliers add column if not exists ask_seats boolean not null default false;

create table if not exists supplier_seat_requests (
  id uuid primary key default gen_random_uuid(),
  website_id uuid not null references websites(id) on delete cascade,
  supplier_id uuid not null references suppliers(id) on delete cascade,
  tour_id uuid not null references group_tours(id) on delete cascade,
  departure_date date not null,
  -- WAITING: chưa có câu trả lời. OPEN: còn chỗ. FULL: hết chỗ.
  status text not null default 'WAITING' check (status in ('WAITING', 'OPEN', 'FULL')),
  -- Số chỗ họ báo, chỉ xem trong Admin.
  seats_left integer check (seats_left between 1 and 1000),
  -- Khách hỏi ngày này: [{"id": "<form_submissions.id>", "at": "...", "guests": "4 người"}].
  customers jsonb not null default '[]'::jsonb check (jsonb_typeof(customers) = 'array' and length(customers::text) <= 20000),
  -- Lần gần nhất nhân viên đã hỏi mà họ chưa trả lời.
  asked_at timestamptz,
  answered_at timestamptz,
  answered_by uuid references auth.users(id),
  -- Còn chỗ: hết giờ này web về "Liên hệ để biết chỗ".
  valid_until timestamptz,
  reminded_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check ((status = 'WAITING') = (answered_at is null)),
  check (status = 'OPEN' or (seats_left is null and valid_until is null)),
  check (status <> 'OPEN' or valid_until is not null)
);
-- Hai khách hỏi cùng một ngày là một lần hỏi nhà cung cấp.
create unique index if not exists supplier_seat_requests_waiting_uniq on supplier_seat_requests(tour_id, departure_date) where status = 'WAITING';
create index if not exists supplier_seat_requests_answers_idx on supplier_seat_requests(tour_id, departure_date, answered_at desc) where status <> 'WAITING';
create index if not exists supplier_seat_requests_site_idx on supplier_seat_requests(website_id, created_at desc);
create index if not exists supplier_seat_requests_supplier_idx on supplier_seat_requests(supplier_id);
