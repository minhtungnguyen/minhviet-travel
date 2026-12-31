-- 0058_supplier_seat_requests_policies.sql
-- Purpose: RLS, trigger và hàm công khai cho migrations/0084_supplier_seat_requests.sql.
--   Xem và ghi kết quả hỏi chỗ = supplier.read (người được biết tour của nhà
--   cung cấp nào). SALES không có quyền này nên không thấy tên nhà cung cấp;
--   họ nhận kết quả qua nhóm Telegram bán hàng.
--   Bật "phải hỏi chỗ" = supplier.manage (policy sẵn có của bảng suppliers).
--   Khách chỉ đọc qua hàm group_tour_seat_asks(): mã tour đang đăng, ngày,
--   còn hay hết. Không có tên nhà cung cấp, số chỗ hay thông tin khách.
--
-- Rollback:
--   drop function if exists group_tour_seat_asks();
--   drop trigger if exists supplier_seat_requests_guard on supplier_seat_requests;
--   drop function if exists supplier_seat_requests_guard();
--   drop policy if exists "supplier_seat_requests_read" on supplier_seat_requests;
--   drop policy if exists "supplier_seat_requests_insert" on supplier_seat_requests;
--   drop policy if exists "supplier_seat_requests_update" on supplier_seat_requests;
--   revoke insert (source_type), update (source_type) on supplier_price_sheets from authenticated;

grant insert (source_type), update (source_type) on supplier_price_sheets to authenticated;

alter table supplier_seat_requests enable row level security;
revoke all on supplier_seat_requests from anon, authenticated;
grant select on supplier_seat_requests to authenticated;
grant insert (tour_id, departure_date) on supplier_seat_requests to authenticated;
-- asked_at chỉ là dấu "đã hỏi, chưa trả lời"; giờ thật do trigger ghi.
grant update (status, seats_left, asked_at) on supplier_seat_requests to authenticated;
grant all on supplier_seat_requests to service_role;

drop policy if exists "supplier_seat_requests_read" on supplier_seat_requests;
create policy "supplier_seat_requests_read" on supplier_seat_requests for select to authenticated
  using ((select auth_has_permission('supplier.read')) and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_seat_requests_insert" on supplier_seat_requests;
create policy "supplier_seat_requests_insert" on supplier_seat_requests for insert to authenticated
  with check (auth_has_permission('supplier.read') and website_id in (select auth_user_website_ids()));
drop policy if exists "supplier_seat_requests_update" on supplier_seat_requests;
create policy "supplier_seat_requests_update" on supplier_seat_requests for update to authenticated
  using (auth_has_permission('supplier.read') and website_id in (select auth_user_website_ids()))
  with check (auth_has_permission('supplier.read') and website_id in (select auth_user_website_ids()));

-- Website, nhà cung cấp, người và giờ trả lời luôn do database ghi.
create or replace function supplier_seat_requests_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    select t.website_id, t.supplier_id into new.website_id, new.supplier_id from group_tours t where t.id = new.tour_id;
    if new.supplier_id is null then
      raise exception 'Tour này chưa gắn nhà cung cấp' using errcode = '23514';
    end if;
    new.created_by := auth.uid();
  end if;
  if new.status = 'WAITING' then
    new.answered_at := null;
    new.answered_by := null;
    new.seats_left := null;
    new.valid_until := null;
    if tg_op = 'UPDATE' and new.asked_at is distinct from old.asked_at then
      new.asked_at := now();
      new.reminded_at := null;
    end if;
  elsif tg_op = 'INSERT' or (new.status, new.seats_left, new.asked_at) is distinct from (old.status, old.seats_left, old.asked_at) then
    new.answered_at := now();
    new.answered_by := auth.uid();
    if new.status = 'FULL' then new.seats_left := null; end if;
    new.valid_until := case when new.status = 'OPEN' then now() + interval '24 hours' end;
  end if;
  return new;
end;
$$;
revoke execute on function supplier_seat_requests_guard() from public, anon, authenticated;
drop trigger if exists supplier_seat_requests_guard on supplier_seat_requests;
create trigger supplier_seat_requests_guard before insert or update on supplier_seat_requests
  for each row execute function supplier_seat_requests_guard();

-- Trang web: một dòng ASK cho mỗi tour đang đăng phải hỏi chỗ, và câu trả lời
-- mới nhất còn hiệu lực của từng ngày.
create or replace function group_tour_seat_asks()
returns table (tour_id uuid, departure_date date, status text, answered_at timestamptz, valid_until timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  with asking as (
    select t.id, t.supplier_id from group_tours t join suppliers s on s.id = t.supplier_id
    where s.ask_seats and t.status = 'PUBLISHED' and t.deleted_at is null
  )
  select a.id, null::date, 'ASK', null::timestamptz, null::timestamptz from asking a
  union all
  select r.tour_id, r.departure_date, r.status, r.answered_at, r.valid_until from (
    select distinct on (q.tour_id, q.departure_date) q.tour_id, q.departure_date, q.status, q.answered_at, q.valid_until
    from supplier_seat_requests q join asking a on a.id = q.tour_id and a.supplier_id = q.supplier_id
    where q.status <> 'WAITING' and q.departure_date >= (now() at time zone 'Asia/Ho_Chi_Minh')::date
    order by q.tour_id, q.departure_date, q.answered_at desc
  ) r
  where r.status = 'FULL' or r.valid_until > now()
$$;
revoke execute on function group_tour_seat_asks() from public;
grant execute on function group_tour_seat_asks() to anon, authenticated, service_role;
