-- 0063_draft_article_ve_vui_choi.sql
-- ONE DRAFT article for the new category "Vé vui chơi & Khu giải trí"
-- (seed 0062 must run first). Status DRAFT: it does NOT appear on the
-- website until an editor reviews it in Admin → Tin tức and publishes it.
-- No prices, no figures; generic advice only. Linked to service topic
-- "ve-vui-choi" so, once published, it also shows on /ve-vui-choi.
-- Safe to re-run (on conflict do nothing).
--
-- Rollback: delete from content_articles where slug = 'kinh-nghiem-mua-ve-sun-world-vinwonders-chon-ve-gio-mo-cua-ve-doan' and status = 'DRAFT';

with site as (
  select id from websites where lower(domain) = 'minhviettravel.com'
),
author as (
  select id from content_authors where lower(slug) = 'ban-bien-tap'
),
inserted as (
  insert into content_articles (
    website_id, locale, slug, primary_category_id, author_id, status, title, excerpt, body, search_text,
    cover_image_path, schema_type, is_featured, reading_minutes
  )
  select site.id, 'vi', 'kinh-nghiem-mua-ve-sun-world-vinwonders-chon-ve-gio-mo-cua-ve-doan', c.id, (select id from author), 'DRAFT', 'Kinh nghiệm mua vé Sun World, VinWonders: chọn vé, giờ mở cửa và vé đoàn', 'Những điều nên kiểm tra trước khi mua vé khu vui chơi: loại vé, ngày đi, giờ hoạt động, chiều cao trẻ em và cách đặt vé cho cả đoàn.',
    '[{"type": "paragraph", "text": "Sun World và VinWonders có nhiều khu ở khắp cả nước, mỗi khu một kiểu trải nghiệm: cáp treo, công viên nước, công viên chủ đề, show diễn buổi tối. Một chút chuẩn bị trước khi mua vé giúp cả nhà hoặc cả đoàn chơi trọn ngày mà không bị bất ngờ ở cổng."}, {"type": "heading", "level": 2, "text": "1. Chọn đúng loại vé"}, {"type": "list", "ordered": false, "items": ["Đọc kỹ vé gồm những khu, trò chơi hay show nào; có khu, vé cáp treo và vé công viên được bán riêng.", "Xem vé áp dụng cho ngày thường hay cả cuối tuần, lễ Tết.", "Vé trẻ em thường tính theo chiều cao: đo chiều cao của bé trước khi mua để chọn đúng loại vé."]}, {"type": "heading", "level": 2, "text": "2. Kiểm tra giờ hoạt động và lịch show"}, {"type": "paragraph", "text": "Giờ mở cửa, lịch show và các khu tạm đóng để bảo trì có thể thay đổi theo mùa. Hãy xem thông tin mới nhất trên trang đặt vé hoặc hỏi Minh Việt trước ngày đi, nhất là khi đi vào mùa mưa bão hoặc dịp lễ."}, {"type": "heading", "level": 2, "text": "3. Đặt vé trước ngày đi"}, {"type": "list", "ordered": false, "items": ["Mua vé trực tuyến trên vevuichoi.vn, website bán vé vui chơi của Minh Việt Travel, để không phải xếp hàng mua vé tại quầy.", "Lưu sẵn mã vé trên điện thoại và mang theo giấy tờ khi khu vui chơi yêu cầu.", "Cần đổi ngày, gọi hotline trước khi đi để được hướng dẫn theo điều kiện của từng loại vé."]}, {"type": "heading", "level": 2, "text": "4. Đi theo đoàn: công ty, trường học, gia đình đông người"}, {"type": "paragraph", "text": "Với đoàn đông, Minh Việt báo giá theo số lượng và ngày đi, có thể ghép thêm xe đưa đón, bữa ăn và hướng dẫn viên. Bạn gửi yêu cầu ở mục Vé đoàn trên trang Vé vui chơi hoặc gọi hotline để được tư vấn."}, {"type": "paragraph", "text": "Thông tin trong bài mang tính hướng dẫn chung. Điều kiện vé, giờ hoạt động và chương trình của từng khu do đơn vị vận hành quyết định, vui lòng kiểm tra lại trước khi đi."}]'::jsonb, 'kinh nghiem mua ve sun world, vinwonders: chon ve, gio mo cua va ve doan nhung dieu nen kiem tra truoc khi mua ve khu vui choi: loai ve, ngay di, gio hoat dong, chieu cao tre em va cach dat ve cho ca doan. sun world va vinwonders co nhieu khu o khap ca nuoc, moi khu mot kieu trai nghiem: cap treo, cong vien nuoc, cong vien chu de, show dien buoi toi. mot chut chuan bi truoc khi mua ve giup ca nha hoac ca doan choi tron ngay ma khong bi bat ngo o cong. 1. chon dung loai ve 2. kiem tra gio hoat dong va lich show gio mo cua, lich show va cac khu tam dong de bao tri co the thay doi theo mua. hay xem thong tin moi nhat tren trang dat ve hoac hoi minh viet truoc ngay di, nhat la khi di vao mua mua bao hoac dip le. 3. dat ve truoc ngay di 4. di theo doan: cong ty, truong hoc, gia dinh dong nguoi voi doan dong, minh viet bao gia theo so luong va ngay di, co the ghep them xe dua don, bua an va huong dan vien. ban gui yeu cau o muc ve doan tren trang ve vui choi hoac goi hotline de duoc tu van. thong tin trong bai mang tinh huong dan chung. dieu kien ve, gio hoat dong va chuong trinh cua tung khu do don vi van hanh quyet dinh, vui long kiem tra lai truoc khi di. doc ky ve gom nhung khu, tro choi hay show nao; co khu, ve cap treo va ve cong vien duoc ban rieng. xem ve ap dung cho ngay thuong hay ca cuoi tuan, le tet. ve tre em thuong tinh theo chieu cao: do chieu cao cua be truoc khi mua de chon dung loai ve. mua ve truc tuyen tren vevuichoi.vn, website ban ve vui choi cua minh viet travel, de khong phai xep hang mua ve tai quay. luu san ma ve tren dien thoai va mang theo giay to khi khu vui choi yeu cau. can doi ngay, goi hotline truoc khi di de duoc huong dan theo dieu kien cua tung loai ve.',
    '/images/ho-so-nang-luc/dv-vui-choi.webp', 'BlogPosting', false, 3
  from site
  join content_categories c on c.website_id = site.id and c.locale = 'vi' and lower(c.slug) = 've-vui-choi' and c.deleted_at is null
  on conflict (website_id, locale, lower(slug)) where deleted_at is null do nothing
  returning id, website_id
)
insert into content_article_service_topics (article_id, topic_id)
select i.id, t.id
from inserted i
join content_service_topics t on t.website_id = i.website_id and t.key = 've-vui-choi'
on conflict (article_id, topic_id) do nothing;
