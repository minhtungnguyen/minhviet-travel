-- 0021_announcement_popup.sql
-- Moves the pop-up text that used to be hard-coded on the site into
-- Admin → Popup / Thông báo, so the live site keeps showing it after deploy
-- and staff can edit or switch it off. Requires migration 0029.
-- Only inserts when the main website has no announcement yet.

insert into announcements (website_id, title, message, cta_label, show_contacts, status)
select
  '00000000-0000-4000-8000-000000000003',
  'Minh Việt Travel đang nâng cấp hệ thống',
  E'Kính chào Quý khách,\n\nChúng tôi đang nâng cấp website Minh Việt Travel nhằm mang đến trải nghiệm đặt dịch vụ nhanh hơn, thông minh hơn và thuận tiện hơn.\n\nTrong thời gian này, một số nội dung, chương trình và tính năng trên website vẫn đang trong quá trình hoàn thiện, vì vậy có thể chưa phản ánh đầy đủ các sản phẩm và mức giá hiện hành.\n\nĐể được tư vấn và hỗ trợ nhanh nhất, Quý khách vui lòng liên hệ trực tiếp với chúng tôi.',
  'Tiếp tục vào website',
  true,
  'ACTIVE'
where not exists (
  select 1 from announcements where website_id = '00000000-0000-4000-8000-000000000003'
);
