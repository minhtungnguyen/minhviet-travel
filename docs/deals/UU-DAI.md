# Tab Ưu đãi (/uu-dai)

Bảng tin khuyến mãi của Minh Việt Travel. Mỗi ưu đãi là **một bài viết của Tin tức** (chuyên mục `uu-dai`) kèm "nhãn ưu đãi" (`content_articles.deal`). Không có hệ thống riêng: dùng chung quy trình duyệt/đăng, lịch sử sửa, nhật ký và SEO của Content Hub (PR #6).

## Sửa ở đâu (không cần sửa code)

| Muốn đổi | Vào |
|---|---|
| Thêm / sửa / gỡ ưu đãi, ảnh bìa, nhãn, hạn chót, điều kiện, nút | Admin → **Ưu đãi** |
| Tiêu đề trang, ảnh đầu trang, link + tên nhóm Zalo, hotline | Admin → Ưu đãi → *Cài đặt trang Ưu đãi* (lưu ở `content_categories.landing`) |
| Ảnh bìa, ảnh voucher, logo, ảnh đầu trang | Nút **Tải ảnh lên** ngay trong form (hoặc Chọn từ Thư viện). Ảnh tự vào Thư viện ảnh; tải lại đúng tệp cũ thì dùng lại ảnh đã có |
| Ảnh trong bài | Form ưu đãi → **Tải / chèn ảnh** trên ô Nội dung, chọn kiểu xếp như Tin tức (cùng một trình soạn: `components/admin/content-editor/article-body-editor.tsx`) |

- Hết hạn chót: ưu đãi tự chuyển xuống mục "Đã kết thúc" (trang tự làm mới tối đa 5 phút/lần; lưu trong Admin làm mới ngay).
- Có ngày bắt đầu trong tương lai: hiện nhãn "Sắp mở" và đếm ngược tới ngày mở.
- "Nổi bật": hiện khung lớn đầu trang.
- "Nội dung mẫu": hiện nhãn mẫu, không cho Google lập chỉ mục, không vào sitemap.
- Quyền: MARKETING soạn và gửi duyệt; MANAGER/ADMIN đăng. Sửa ưu đãi đang hiển thị (kể cả chỉ đổi hạn chót) cần quyền đăng bài (DB chặn ở `policies/0010`).

## Hai khối: Ưu đãi tour Minh Việt và Ưu đãi từ đối tác (brief mục 14)

- Trong form ưu đãi, mục **Ai cung cấp ưu đãi** chọn "Ưu đãi tour Minh Việt" hoặc "Ưu đãi từ đối tác".
- Ưu đãi đối tác lưu thêm khối `deal.partner` (tên, logo, website, nhóm khách, đối tượng áp dụng, cách nhận). Bắt buộc: tên đối tác, đối tượng, quyền lợi, điều kiện, hạn chót, ít nhất một bước cách nhận.
- Nhóm khách: Doanh nghiệp & đoàn thể, Khách lẻ & gia đình, Mọi khách hàng (lọc bằng chip trên trang).
- Khối đối tác nằm dưới khối Minh Việt, màu xanh, thẻ gọn; chỉ hiện khi có ít nhất một ưu đãi đối tác đang hiển thị và còn hạn. Ưu đãi đối tác hết hạn tự ẩn (không vào mục Đã kết thúc). Ưu đãi nổi bật đầu trang chỉ lấy từ khối Minh Việt.
- Tiêu đề, lời giới thiệu hai khối và ghi chú cuối khối đối tác: Admin → Ưu đãi → Cài đặt trang Ưu đãi.
- Không cần migration: `deal` là jsonb. 3 thẻ đối tác mẫu (`lib/deals/deal-partner-seed.ts`) chỉ hiện khi không có database (Preview), không ghi vào database.

## Tách "nhà cung cấp" và "đối tác" (09/12/2026)

- Ưu đãi không phải tour Minh Việt chia hai loại, lưu ở `deal.partner.kind`:
  - `nha-cung-cap`: hãng bay, khách sạn, khu vui chơi, bảo hiểm, du thuyền… nơi Minh Việt bán dịch vụ (ví dụ Shenzhen Airlines).
  - `doi-tac`: doanh nghiệp ngành khác tặng voucher cho khách Minh Việt (Dr Green, FDI Work…).
- Admin → Ưu đãi → form ưu đãi → **Loại ưu đãi: ai cung cấp** có 3 lựa chọn: Minh Việt / Nhà cung cấp / Đối tác. Bấm Lưu là `kind` được ghi.
- Ưu đãi lưu trước ngày này chưa có `kind`: website tự đoán theo tên (`lib/deals/partner-kind.ts`, có chữ như Airlines, khách sạn, VinWonders, bảo hiểm… → nhà cung cấp; còn lại → đối tác). Chọn trong Admin luôn thắng.
- Trang /uu-dai có tab lọc dưới ảnh bìa: Tất cả / Minh Việt / Nhà cung cấp / Đối tác (tab chỉ hiện khi loại đó có ưu đãi còn hạn). Link chia sẻ được: `/uu-dai#nha-cung-cap`, `/uu-dai#doi-tac`, `/uu-dai#minh-viet`.
- Chữ sửa trong Admin → Ưu đãi → Cài đặt trang: tên tab đầu, tiêu đề (= tên tab), dòng nhỏ trên tiêu đề, nhãn trên từng thẻ, giới thiệu, ghi chú cuối của khối nhà cung cấp và khối đối tác. Để trống = chữ mặc định trong `DEFAULT_DEAL_LANDING`.
- Không migration, không seed.

## Database (chưa chạy lên production)

Thứ tự, sau 0020/0021/policies 0008/seeds 0012 (đã có trên prod):
1. `migrations/0023_content_deals.sql`: thêm cột `content_articles.deal`, `content_categories.landing` (chỉ thêm, không xoá gì).
2. `policies/0010_content_deals_guard.sql`: CREATE OR REPLACE hàm guard, không DROP.
3. `seeds/0015_content_deals.sql`: chuyên mục "Ưu đãi" + 7 ưu đãi MẪU ở trạng thái **nháp** (không tự lên web). Sinh từ `lib/deals/deal-seed.ts`: `UPDATE_DEAL_SEED=1 pnpm vitest run lib/deals/deal-seed.test.ts`.

Khi DB chưa có 0023 (hoặc Preview không có Supabase), trang hiện 7 ưu đãi mẫu có nhãn "Nội dung mẫu" để duyệt giao diện. Khi đã có DB, trang chỉ hiện bài đã đăng; chưa có bài nào thì hiện ô mời vào nhóm Zalo.

## Khác

- `/deals` (link cũ ở menu, trước đây 404) chuyển 308 sang `/uu-dai`.
- Bài ưu đãi vẫn xuất hiện trong luồng Tin tức nhưng link về `/uu-dai/[slug]`; `/tin-tuc/uu-dai` và `/tin-tuc/[bai-uu-dai]` chuyển hướng về đây.
- Nhóm Zalo "Ưu đãi du lịch Minh Việt": https://zalo.me/g/iqjkjm489 (mặc định, đổi được trong Admin). Nếu xoá link trong Admin, nút dẫn tới Zalo 0934 368 132.
