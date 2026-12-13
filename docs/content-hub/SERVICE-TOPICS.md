# Chủ đề dịch vụ liên quan (Tin tức → trang dịch vụ)

Brief: `docs/roadmap/CLAUDE-BRIEF-NEWS-SERVICE-TOPICS-AND-RELATED-CONTENT.md` (viết theo nhánh cũ
`sprint7-tour-cms-mvp`; trên `main` các khái niệm được ánh xạ như bảng dưới, chủ dự án duyệt cổng A 13/12/2026).

| Brief (nhánh cũ) | main |
|---|---|
| `cms_pages` / versions | `content_articles` (+ `content_article_revisions`) |
| `news_article_categories` (1 chuyên mục) | `content_articles.primary_category_id` — giữ nguyên |
| Chủ đề dịch vụ (mới) | `content_service_topics` + `content_article_service_topics` (migration 0047) |
| Hạn hiển thị (mới) | `content_articles.expires_at` ("Hiển thị đến") |

## Hai trục khác nhau
- **Chuyên mục chính**: đúng 1, xếp bài trong `/tin-tuc`.
- **Chủ đề dịch vụ liên quan**: 0..n, đưa bài vào khối bài của trang dịch vụ.

## Ai làm gì
- Gắn/bỏ chủ đề, đặt "Hiển thị đến": người có `content.article.update`; bài đang hiển thị cần thêm `content.article.publish` (như sửa chữ). Kiểm tra ở service (`ContentService.updateArticleServing`) và lại ở RLS (policies/0030).
- Thêm/đổi tên/ẩn chủ đề: `content.taxonomy.manage` (chưa có màn hình; làm bằng SQL khi cần). Không xóa chủ đề đang dùng (FK restrict) — chuyển INACTIVE.
- Ghi audit `content.article.service_topics_changed` / `content.article.expires_at_changed` khi có thay đổi thật.

## Trang nào hiện chủ đề nào
`lib/content/service-topic-routes.ts` (một chỗ duy nhất, có test kiểm tra route tồn tại). Đợt này chỉ `/ve-may-bay`
render khối (`<ServiceTopicArticles path="/ve-may-bay" />`, sau khối vé đoàn, trước Hỏi đáp).
Chữ/bật-tắt/số bài: Admin → Nội dung trang → "Bài viết theo trang dịch vụ" (CMS key `bai-viet-theo-dich-vu`).

## Quy tắc hiển thị
PUBLISHED, `published_at <= now`, chưa xóa, chưa qua `expires_at`, đúng website + `vi`; nổi bật → mới nhất → id.
0 bài → khối ẩn. Không có bài mẫu/seed. Không gọi AI. Trang bài đã qua hạn vẫn mở, có ghi chú (chữ trong CMS).
Làm mới: lưu/đăng/gỡ bài revalidate `/ve-may-bay`; trang cũng tự làm mới mỗi 5 phút (bài hết hạn biến mất trong ≤5 phút).

## Mở rộng sang trang khác
Thêm `blockKey` cho route, thêm section vào `serviceTopicBlockContentSchema`, đặt `<ServiceTopicArticles path=… />`.
Điểm ưu tiên (13/12): MICE (3 bài) > Visa (1) > Khách sạn/Du thuyền, Tour (cần gắn tay) > Vé vui chơi, Thuê xe, Combo, Bảo hiểm (0 bài).

## Chưa làm / còn hở
- Màn hình quản lý danh sách chủ đề (đổi tên/ẩn) — SQL tạm.
- Kho bài bảo hiểm riêng (`/insurance/kien-thuc`) chưa hợp nhất với Tin tức.
- Đo lường (impressions/clicks của khối): chưa gắn sự kiện GA4 riêng.
