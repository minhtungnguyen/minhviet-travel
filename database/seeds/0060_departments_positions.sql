-- 0060: phòng ban + chức vụ thật của Minh Việt Travel (chủ dự án chốt 14/12/2026)
--   * Thêm Phòng Kinh doanh, Phòng Kế toán (4 phòng cũ giữ nguyên).
--   * Mỗi phòng đủ 3 chức vụ: Trưởng phòng (level 1), Phó phòng (2), Nhân viên (3).
-- Chỉ thêm dữ liệu, không đổi cấu trúc bảng. Chạy lại nhiều lần vẫn an toàn (on conflict).
-- Rollback: xem cuối file.

begin;

insert into departments (id, organization_id, business_unit_id, office_id, name, code, status) values
  ('00000000-0000-4000-8000-000000000034', '00000000-0000-4000-8000-000000000001', null, '00000000-0000-4000-8000-000000000010', 'Phòng Kinh doanh', 'DEPT_SALES', 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000035', '00000000-0000-4000-8000-000000000001', null, '00000000-0000-4000-8000-000000000010', 'Phòng Kế toán', 'DEPT_ACCOUNTING', 'ACTIVE')
on conflict (id) do update set name = excluded.name, status = excluded.status;

insert into positions (id, department_id, title, level, status) values
  ('00000000-0000-4000-8000-000000000300', '00000000-0000-4000-8000-000000000030', 'Trưởng phòng', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000030', 'Phó phòng', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000030', 'Nhân viên', 3, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000031', 'Trưởng phòng', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000031', 'Phó phòng', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000305', '00000000-0000-4000-8000-000000000031', 'Nhân viên', 3, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000306', '00000000-0000-4000-8000-000000000032', 'Trưởng phòng', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000307', '00000000-0000-4000-8000-000000000032', 'Phó phòng', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000308', '00000000-0000-4000-8000-000000000032', 'Nhân viên', 3, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000309', '00000000-0000-4000-8000-000000000033', 'Trưởng phòng', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000310', '00000000-0000-4000-8000-000000000033', 'Phó phòng', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000311', '00000000-0000-4000-8000-000000000033', 'Nhân viên', 3, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000312', '00000000-0000-4000-8000-000000000034', 'Trưởng phòng', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000313', '00000000-0000-4000-8000-000000000034', 'Phó phòng', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000314', '00000000-0000-4000-8000-000000000034', 'Nhân viên', 3, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000315', '00000000-0000-4000-8000-000000000035', 'Trưởng phòng', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000316', '00000000-0000-4000-8000-000000000035', 'Phó phòng', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000317', '00000000-0000-4000-8000-000000000035', 'Nhân viên', 3, 'ACTIVE')
on conflict (id) do update set title = excluded.title, level = excluded.level, status = excluded.status;

commit;

-- Kiểm tra sau khi chạy (kỳ vọng: 6 phòng, 18 chức vụ):
--   select d.name, count(p.*) from departments d left join positions p on p.department_id = d.id group by d.name order by d.name;

-- Rollback (chỉ khi chưa gán nhân viên nào vào các chức vụ/phòng mới;
-- employee_profiles.department_id/position_id là "on delete set null" nên không mất nhân viên):
--   delete from positions where id::text like '00000000-0000-4000-8000-0000000003%';
--   delete from departments where id in ('00000000-0000-4000-8000-000000000034', '00000000-0000-4000-8000-000000000035');
