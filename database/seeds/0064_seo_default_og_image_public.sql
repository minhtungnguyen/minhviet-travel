-- 0064_seo_default_og_image_public.sql
-- Purpose: cho phép web (khách chưa đăng nhập) đọc ô Admin → Cài đặt → SEO
-- "seo.default_og_image" (ảnh chia sẻ mặc định cho Zalo/Facebook).
--
-- Vì sao cần: ô này sinh ra với visibility INTERNAL (0004) nên web công khai
-- không đọc được. Ảnh chia sẻ vốn là ảnh công khai, nên chuyển sang PUBLIC là
-- đúng bản chất, không lộ thêm gì. Chỉ đổi 1 dòng định nghĩa, không đụng giá
-- trị đã lưu. Chạy lại nhiều lần vẫn an toàn.
--
-- Chưa chạy trên production: cần chủ dự án duyệt riêng.
-- Hoàn tác: update setting_definitions set visibility = 'INTERNAL' where key = 'seo.default_og_image';
begin;

update setting_definitions
   set visibility = 'PUBLIC',
       description = 'Ảnh chia sẻ mặc định khi gửi link lên Zalo/Facebook, dùng cho trang không có ảnh riêng. Dán đường dẫn ảnh 1200×630 (ảnh trong Thư viện ảnh hoặc /images/...). Để trống = web tự vẽ thẻ logo Minh Việt Travel.'
 where key = 'seo.default_og_image';

commit;
