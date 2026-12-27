-- 0072_group_tour_seats.sql
-- Purpose (Số chỗ tour ghép theo bảng nhà cung cấp, owner 28/12/2026):
--   1. group_tour_sheet_links: tour trên web đi theo chương trình nào trong
--      bảng tổng hợp của nhà cung cấp (nhân viên nối một lần).
--   2. group_tour_seats: tình trạng chỗ từng ngày khởi hành mà nhà cung cấp
--      ghi, và ngày đọc. Máy chủ ghi lại sau mỗi lần đọc bảng. Để riêng, không
--      ghi vào group_tour_departures, nên không đụng giá, ngày hay tình trạng
--      nhân viên tự đặt.
-- Web chỉ ghi tình trạng (Nhận khách, Sắp đầy, Hết chỗ). Con số chỉ xem trong Admin.
--
-- Additive only. Cần 0071. RLS + guards in policies/0052. Không quyền mới, không seed.
--
-- Rollback:
--   drop trigger if exists group_tours_forget_sheet_link on group_tours;
--   drop function if exists group_tours_forget_sheet_link();
--   drop table if exists group_tour_seats;
--   drop table if exists group_tour_sheet_links;
--   drop function if exists group_tour_sheet_links_guard();

create table if not exists group_tour_sheet_links (
  -- Một tour theo một chương trình; một chương trình có thể có nhiều tour.
  tour_id uuid primary key references group_tours(id) on delete cascade,
  price_sheet_id uuid not null references supplier_price_sheets(id) on delete cascade,
  -- key, tab, name của SheetProgram (lib/supplier-sheets/model.ts).
  program_key text not null check (length(program_key) between 1 and 1000),
  program_tab text check (program_tab is null or length(program_tab) <= 100),
  program_name text not null check (length(program_name) <= 200),
  linked_by uuid references auth.users(id),
  linked_at timestamptz not null default now()
);
create index if not exists group_tour_sheet_links_sheet_idx on group_tour_sheet_links(price_sheet_id);

create table if not exists group_tour_seats (
  tour_id uuid not null references group_tours(id) on delete cascade,
  departure_date date not null,
  -- Trống = họ chỉ ghi tổng số chỗ ("50/chuyến"), chưa rõ còn hay hết.
  status text check (status in ('OPEN', 'LIMITED', 'PAUSED', 'FULL')),
  seats_total integer check (seats_total between 0 and 1000),
  -- Chỉ có khi nhà cung cấp thật sự đếm số còn lại.
  seats_left integer check (seats_left between 0 and 1000),
  -- Nguyên văn họ ghi: "10/25", "TẠM FULL".
  source_text text not null check (length(source_text) <= 120),
  -- Quá 2 ngày không đọc được bảng thì web coi như chưa rõ.
  checked_at timestamptz not null,
  primary key (tour_id, departure_date)
);
