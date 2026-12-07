-- 0031_travel_company_roles.sql
-- Bước R1 của bản thiết kế vai trò và phân quyền (07/12/2026, chủ web duyệt):
-- /mnt/project-files/thiet-ke-vai-tro-phan-quyen/THIET-KE-VAI-TRO-PHAN-QUYEN.md
--
-- Chỉ THÊM, không thu quyền của ai:
--   1. Đổi tên hiển thị 8 vai trò cũ sang tiếng Việt (giữ nguyên `key`).
--   2. Thêm 10 vai trò mới cho một công ty lữ hành đầy đủ.
--   3. Thêm 6 quyền nhạy cảm cho các module sắp có (giá vốn, chiết khấu,
--      xuất khách, gửi hàng loạt, tích hợp). Chưa code/policy nào dùng tới.
--   4. Gán quyền cho vai trò mới trên các module ĐÃ CÓ, theo ma trận mục 3.
--
-- Quyền theo phạm vi (của mình / của nhóm) chưa thực thi được ở bước này:
-- `auth_has_permission()` chưa đọc `role_scopes`. Vì vậy vai trò nào chỉ được
-- quyền "của mình / của nhóm" thì CHƯA được cấp quyền đó; sẽ cấp ở bước R2
-- (lead theo người phụ trách) và R5 (module giá vốn, xuất dữ liệu, chiến dịch).
-- Riêng SALES hiện vẫn đọc mọi lead (như trước); R2 thu hẹp về "khách của mình"
-- theo quyết định của chủ web 07/12/2026.
--
-- Chạy sau seeds/0003, 0006, 0008, 0012, 0014, 0018, 0020, 0024, 0029.
-- Chạy lại nhiều lần vẫn an toàn.
--
-- Quay lui: delete from user_roles where role_id in (vai trò mới); delete
-- from roles where key in (10 mã mới); delete from permissions where key in
-- (6 mã mới); đổi lại name/description cũ của 8 vai trò (seeds/0003).

-- 1 + 2. Vai trò ---------------------------------------------------------------
insert into roles (key, name, description, is_system, status) values
  ('SUPER_ADMIN', 'Quản trị hệ thống', 'Toàn quyền kỹ thuật: định nghĩa vai trò, cấu hình tích hợp, khóa API. Tối đa 2 người, bắt buộc MFA.', true, 'ACTIVE'),
  ('ADMIN', 'Quản trị viên', 'Tạo tài khoản, gán vai trò có sẵn, cài đặt website và menu. Không sửa định nghĩa vai trò, không xem giá vốn.', true, 'ACTIVE'),
  ('MANAGER', 'Giám đốc điều hành', 'Điều phối kinh doanh, điều hành, marketing; duyệt báo giá và nội dung; xem báo cáo.', false, 'ACTIVE'),
  ('SALES', 'Nhân viên kinh doanh', 'Nhận lead, tư vấn, lập báo giá, chốt booking cho khách mình phụ trách.', false, 'ACTIVE'),
  ('BOOKING', 'Booker (đặt dịch vụ)', 'Đặt phòng, vé máy bay, vé tham quan, du thuyền cho booking được giao.', false, 'ACTIVE'),
  ('OPERATION', 'Điều hành tour', 'Lập lịch đoàn, đặt xe, hướng dẫn viên, nhà hàng; theo dõi đoàn được giao.', false, 'ACTIVE'),
  ('MARKETING', 'Marketing', 'Banner, ưu đãi, popup, SEO, soạn chiến dịch; chỉ xem số liệu lead tổng hợp.', false, 'ACTIVE'),
  ('VIEWER', 'Chỉ xem', 'Xem nội dung và báo cáo tổng hợp; không thấy dữ liệu cá nhân của khách.', false, 'ACTIVE'),
  ('CEO', 'Chủ doanh nghiệp / Tổng giám đốc', 'Xem toàn bộ kinh doanh, giá vốn, báo cáo; duyệt chiết khấu vượt ngưỡng, duyệt gửi hàng loạt, xuất danh sách khách.', false, 'ACTIVE'),
  ('SALES_MANAGER', 'Trưởng phòng kinh doanh', 'Chia lead, duyệt báo giá và chiết khấu trong ngưỡng, xem kết quả cả nhóm.', false, 'ACTIVE'),
  ('CUSTOMER_CARE', 'Chăm sóc khách hàng', 'Gọi lại sau tour, xử lý khiếu nại, trả lời bình luận và hỏi đáp. Không xem giá vốn.', false, 'ACTIVE'),
  ('OPS_MANAGER', 'Trưởng điều hành', 'Phân công điều hành, duyệt chi phí phát sinh của đoàn, khóa đoàn, xem giá vốn.', false, 'ACTIVE'),
  ('PRODUCT', 'Sản phẩm & nhà cung cấp', 'Thiết kế tour, nhập tour ghép, showroom, vé; quản lý hợp đồng, bảng giá nhà cung cấp; đặt giá bán.', false, 'ACTIVE'),
  ('TOUR_GUIDE', 'Hướng dẫn viên / điều phối hiện trường', 'Xem lịch trình và danh sách khách của đoàn mình dẫn, báo cáo sự cố, gửi chứng từ chi.', false, 'ACTIVE'),
  ('CHIEF_ACCOUNTANT', 'Kế toán trưởng', 'Duyệt chi, khóa sổ, báo cáo lãi lỗ theo đoàn, công nợ.', false, 'ACTIVE'),
  ('ACCOUNTANT', 'Kế toán / thu chi', 'Ghi thu tiền khách, chi nhà cung cấp, xuất hóa đơn, đối soát công nợ.', false, 'ACTIVE'),
  ('CONTENT_EDITOR', 'Biên tập viên', 'Duyệt và xuất bản tin tức, trang dịch vụ; duyệt bình luận.', false, 'ACTIVE'),
  ('CONTENT_WRITER', 'Người viết bài / CTV nội dung', 'Viết nháp, tải ảnh, gửi duyệt; không tự xuất bản.', false, 'ACTIVE')
on conflict (key) do update set name = excluded.name, description = excluded.description;

-- 3. Quyền nhạy cảm (để sẵn cho module sắp có) -------------------------------
insert into permissions (key, module, action, description) values
  ('finance.cost.read', 'finance', 'read', 'Xem giá vốn, biên lợi nhuận'),
  ('finance.cost.update', 'finance', 'update', 'Sửa giá vốn, bảng giá nhà cung cấp'),
  ('quote.discount.approve', 'quote', 'approve', 'Duyệt chiết khấu vượt ngưỡng sale được tự quyết'),
  ('customer.export', 'customer', 'export', 'Xuất danh sách khách (SĐT, email) ra file'),
  ('campaign.send', 'campaign', 'send', 'Duyệt và gửi email/Zalo hàng loạt'),
  ('integration.manage', 'integration', 'manage', 'Cấu hình tích hợp và khóa API (Resend, Telegram, Zalo OA, Meta, GA4)')
on conflict (key) do update set description = excluded.description;

-- SUPER_ADMIN luôn có mọi quyền, kể cả quyền vừa thêm.
insert into role_permissions (role_id, permission_id)
select r.id, p.id from roles r cross join permissions p
where r.key = 'SUPER_ADMIN'
on conflict do nothing;

-- 4. Gán quyền ---------------------------------------------------------------
-- Mỗi dòng (vai trò, quyền). Quyền chưa tồn tại thì bỏ qua (join), nên
-- file vẫn chạy được trên môi trường thiếu một module.
insert into role_permissions (role_id, permission_id)
select r.id, p.id
from (values
  -- CEO: xem và duyệt toàn bộ kinh doanh; không sửa định nghĩa vai trò,
  -- không quản lý tài khoản, không cấu hình tích hợp, không xóa.
  ('CEO', array[
    'cms.page.read', 'cms.page.update', 'cms.page.publish', 'cms.navigation.update', 'cms.faq.update', 'cms.announcement.update',
    'cms.banner.read', 'cms.banner.manage', 'cms.partner.read', 'cms.partner.manage',
    'content.article.read', 'content.article.create', 'content.article.update', 'content.article.review', 'content.article.publish',
    'content.taxonomy.manage', 'content.author.manage',
    'group_tour.read', 'group_tour.manage', 'group_tour.publish',
    'showroom.read', 'showroom.manage', 'showroom.publish',
    'attraction_ticket.venue.write', 'attraction_ticket.product.write', 'attraction_ticket.content.publish',
    'attraction_ticket.category.write', 'attraction_ticket.booking.read', 'attraction_ticket.booking.cancel', 'attraction_ticket.sync.read',
    'comment.read', 'comment.moderate',
    'forms.submission.read',
    'media.asset.read', 'media.asset.upload',
    'seo.metadata.update', 'seo.redirect.update',
    'settings.website.read', 'audit.read',
    'finance.cost.read', 'quote.discount.approve', 'customer.export', 'campaign.send'
  ]),
  -- Giám đốc điều hành (MANAGER cũ): thêm giá vốn và duyệt chiết khấu.
  ('MANAGER', array['finance.cost.read', 'quote.discount.approve']),
  -- Trưởng phòng kinh doanh. Giá vốn "của nhóm" chờ R5.
  ('SALES_MANAGER', array[
    'cms.page.read', 'settings.website.read', 'forms.submission.read',
    'content.article.read', 'group_tour.read', 'showroom.read', 'cms.partner.read', 'cms.banner.read',
    'comment.read', 'comment.moderate', 'attraction_ticket.booking.read',
    'quote.discount.approve'
  ]),
  -- CSKH: đọc lead "khách đã đi tour" chờ R2 (cần booking).
  ('CUSTOMER_CARE', array[
    'cms.page.read', 'content.article.read', 'group_tour.read', 'showroom.read',
    'comment.read', 'comment.moderate', 'attraction_ticket.booking.read'
  ]),
  ('OPS_MANAGER', array[
    'cms.page.read', 'settings.website.read', 'forms.submission.read',
    'content.article.read', 'group_tour.read', 'group_tour.manage', 'showroom.read', 'showroom.manage',
    'cms.partner.read', 'cms.banner.read', 'comment.read',
    'attraction_ticket.booking.read', 'attraction_ticket.booking.cancel', 'attraction_ticket.sync.read',
    'master_data.manage', 'master_data.destination.update',
    'finance.cost.read', 'finance.cost.update'
  ]),
  ('PRODUCT', array[
    'cms.page.read', 'settings.website.read',
    'content.article.read', 'content.article.create',
    'group_tour.read', 'group_tour.manage', 'group_tour.publish',
    'showroom.read', 'showroom.manage', 'showroom.publish',
    'attraction_ticket.venue.write', 'attraction_ticket.product.write', 'attraction_ticket.content.publish',
    'attraction_ticket.category.write', 'attraction_ticket.sync.read', 'attraction_ticket.sync.trigger',
    'cms.partner.read', 'cms.banner.read', 'comment.read',
    'master_data.manage', 'master_data.destination.update',
    'media.asset.read', 'media.asset.upload',
    'finance.cost.read', 'finance.cost.update'
  ]),
  -- HDV: chỉ xem sản phẩm; "đoàn mình dẫn" chờ module booking/đoàn.
  ('TOUR_GUIDE', array['cms.page.read', 'content.article.read', 'group_tour.read']),
  ('CHIEF_ACCOUNTANT', array[
    'cms.page.read', 'settings.website.read', 'content.article.read', 'group_tour.read', 'showroom.read',
    'attraction_ticket.booking.read', 'audit.read',
    'finance.cost.read', 'finance.cost.update'
  ]),
  ('ACCOUNTANT', array[
    'cms.page.read', 'settings.website.read', 'content.article.read', 'group_tour.read', 'showroom.read',
    'attraction_ticket.booking.read',
    'finance.cost.read', 'finance.cost.update'
  ]),
  ('CONTENT_EDITOR', array[
    'cms.page.read', 'cms.page.update', 'cms.page.publish', 'cms.faq.update',
    'content.article.read', 'content.article.create', 'content.article.update', 'content.article.review', 'content.article.publish',
    'content.taxonomy.manage', 'content.author.manage',
    'group_tour.read', 'group_tour.manage', 'showroom.read', 'showroom.manage',
    'attraction_ticket.venue.write', 'attraction_ticket.product.write',
    'cms.banner.read', 'cms.banner.manage', 'cms.partner.read',
    'comment.read', 'comment.moderate',
    'media.asset.read', 'media.asset.upload',
    'seo.metadata.update', 'settings.website.read'
  ]),
  -- Người viết: nháp, không review/publish.
  ('CONTENT_WRITER', array[
    'cms.page.read', 'content.article.read', 'content.article.create', 'content.article.update',
    'media.asset.read', 'media.asset.upload'
  ])
) as g(role_key, perm_keys)
join roles r on r.key = g.role_key
join permissions p on p.key = any(g.perm_keys)
on conflict do nothing;
