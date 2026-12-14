# Sự kiện GA4 qua GTM — Minh Việt Travel

Container: **GTM-M7492RF5** · GA4: **G-ZYVMGSWS45** (cài trong Admin → Cài đặt → Analytics).

Web chỉ **đẩy sự kiện vào `dataLayer`**; GTM có một thẻ GA4 duy nhất gửi
chúng sang Google. Mã nguồn: `lib/analytics/events.ts`.

## 1. Danh sách sự kiện

| Sự kiện | Khi nào | Tham số gửi kèm |
|---|---|---|
| `generate_lead` | Form tư vấn gửi **thành công** (trang chủ, Liên hệ, MICE, Tour thiết kế, Thuê xe, Tài khoản doanh nghiệp, Tour ghép) | `form_id`, `lead_intent`, `service_interest`, `lead_source` (kênh lần cuối), `lead_campaign` (utm_campaign) |
| `click_phone` | Bấm số hotline (tel:) ở bất kỳ đâu | `link_location` (header, footer, content, contact_dock_mobile, contact_dock_desktop) |
| `click_zalo` | Bấm link Zalo | `link_location` |
| `click_messenger` | Bấm Messenger | `link_location` |
| `click_map` | Bấm Chỉ đường | `link_location` |
| `share` | Nút Chia sẻ: chia sẻ qua điện thoại thành công, sao chép link, Facebook, Email | `method` (native_share, copy_link, facebook, email), `content_type`, `item_id` (slug) |
| `comment_submit` | Gửi câu hỏi / bình luận / trải nghiệm thành công (chờ duyệt) | `content_type`, `item_id`, `comment_kind` |
| `newsletter_signup` | Đăng ký bản tin ở chân trang thành công | `form_id` |
| `view_item` | Mở trang chi tiết tour, tour ghép, ưu đãi, du thuyền, khách sạn | `content_type`, `item_id`, `item_name`, `item_category` + `ecommerce.items` |
| `search` | Ô tìm kiếm lọc trực tiếp (tour ghép, visa, vé vui chơi), sau khi khách ngừng gõ 1,5 giây | `search_term`, `search_area` |
| `compare_tours` | So sánh tour ghép: thấy bảng "Các lựa chọn cùng hành trình" (`view_table`), tick So sánh ở danh sách (`pick`), mở trang so sánh (`open_page`), bấm "Tư vấn cho tôi chọn" (`ask_advice`) | `compare_action`, `item_count`, `item_id` (các slug, nối bằng dấu phẩy), `content_type` |

Mọi sự kiện có thêm `page_path`. Trang `/admin`, `/auth`, `/reset-password` không gửi gì.

**Không bao giờ gửi họ tên, email, SĐT, nội dung form.** Mỗi sự kiện chỉ giữ
các tham số trong bảng trên; giá trị nào trông giống email hoặc số điện
thoại (từ 9 chữ số trở lên) bị bỏ, kể cả khi khách gõ SĐT vào ô tìm kiếm.

## 2. Cài bên GTM (một lần, khoảng 5 phút)

1. GTM → Admin → **Import Container** → chọn file `docs/analytics/gtm-mv-events.json`.
2. Workspace: *Existing* (Default Workspace) → **Merge** → **Rename conflicting tags, triggers and variables** (không ghi đè gì sẵn có).
3. File thêm: 1 trigger `MV - Sự kiện web`, các biến `DLV - …`, 1 thẻ `GA4 - Sự kiện web MV`.
4. **Preview** (Tag Assistant) → mở www.minhviettravel.com → bấm Zalo, mở một tour, gửi form thử → thấy thẻ `GA4 - Sự kiện web MV` chạy 1 lần cho mỗi hành động.
5. **Submit / Publish**.

## 3. Cài bên GA4

1. Admin → Events → bật **Mark as key event** cho `generate_lead` (và nếu muốn: `click_zalo`, `click_phone`).
2. Admin → Custom definitions → tạo *custom dimension* phạm vi Event: `form_id`, `lead_source`, `lead_campaign`, `service_interest`, `link_location`, `method`, `content_type`, `search_area`, `comment_kind`. Không tạo cho `search_term` nếu không cần (GA4 đã có báo cáo tìm kiếm).
3. Admin → Data streams → Enhanced measurement:
   - Giữ **Page views** (gồm "browser history events") và **Site search** (báo cáo `/tin-tuc?q=` dưới tên `view_search_results`, khác tên với `search` nên không trùng).
   - **Tắt Form interactions**: web đã có `generate_lead`/`comment_submit` chính xác hơn; để bật sẽ đếm cả form chưa gửi thành công.

## 4. Kiểm tra không trùng

- Web chỉ nạp **GTM**; gtag.js trực tiếp chỉ được nạp khi Admin để trống mã GTM. Khi chạy GTM, web không gọi `gtag()`.
- Trong GTM chỉ nên có **một** thẻ Google tag (cấu hình) với G-ZYVMGSWS45. Nếu có 2 thẻ cấu hình hoặc một thẻ GA4 "All Pages" thứ hai thì page_view bị nhân đôi: xoá bớt.
- Mỗi hành động chỉ đẩy một sự kiện: form báo lỗi thì không đẩy; bấm lại nút gửi sau khi thành công là một lần gửi mới.
- GTM giữ giá trị cũ trong `dataLayer`, nên mỗi lần đẩy web đặt lại mọi tham số về rỗng trước, tránh `link_location` của lần bấm Zalo trước "dính" sang sự kiện `share` sau.

## 5. Nguồn khách trong Admin

Nguồn khách (kênh lần đầu/lần cuối, UTM, referrer, trang đến) đã được lưu cùng
mỗi yêu cầu tư vấn từ trước (migration 0027), không phụ thuộc GA4. GA4 dùng
để xem hành vi trên web; Admin dùng để biết khách cụ thể đến từ đâu.
