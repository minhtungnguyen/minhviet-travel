-- 0061: phòng "Ban Lãnh đạo" + 6 chức vụ (chủ dự án chốt 14/12/2026)
--   * Ban này KHÔNG có Trưởng phòng / Phó phòng / Nhân viên.
--   * Chức vụ chỉ để hiển thị; quyền hạn vẫn gán riêng ở cột Vai trò.
--   * level = thứ tự hiển thị (1 = Chủ tịch HĐQT ... 6 = CFO).
-- Chỉ thêm dữ liệu, không đổi cấu trúc bảng. Chạy lại nhiều lần vẫn an toàn (on conflict do nothing).
-- Rollback: xem cuối file.

begin;

insert into departments (id, organization_id, business_unit_id, office_id, name, code, status) values
  ('00000000-0000-4000-8000-000000000036', '00000000-0000-4000-8000-000000000001', null, '00000000-0000-4000-8000-000000000010', 'Ban Lãnh đạo', 'DEPT_LEADERSHIP', 'ACTIVE')
on conflict do nothing;

insert into positions (id, department_id, title, level, status) values
  ('00000000-0000-4000-8000-000000000320', '00000000-0000-4000-8000-000000000036', 'Chủ tịch HĐQT', 1, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000321', '00000000-0000-4000-8000-000000000036', 'Tổng Giám đốc', 2, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000322', '00000000-0000-4000-8000-000000000036', 'Giám đốc điều hành (CEO)', 3, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000323', '00000000-0000-4000-8000-000000000036', 'Giám đốc chiến lược (CSO)', 4, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000324', '00000000-0000-4000-8000-000000000036', 'Giám đốc Công nghệ (CTO)', 5, 'ACTIVE'),
  ('00000000-0000-4000-8000-000000000325', '00000000-0000-4000-8000-000000000036', 'Giám đốc Tài chính (CFO)', 6, 'ACTIVE')
on conflict do nothing;

commit;

-- Kiểm tra sau khi chạy (kỳ vọng: 7 phòng; Ban Lãnh đạo có 6 chức vụ):
--   select d.name, count(p.*) from departments d left join positions p on p.department_id = d.id group by d.name order by d.name;

-- Rollback (chỉ khi chưa gán nhân viên nào; employee_profiles.department_id/position_id là "on delete set null"):
--   delete from positions where department_id = '00000000-0000-4000-8000-000000000036';
--   delete from departments where id = '00000000-0000-4000-8000-000000000036';
