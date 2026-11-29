# Combo & Vé vui chơi: showroom nhận báo giá

Cập nhật 2026-11-29. Hai tab `/combo` và `/ve-vui-choi` được làm lại cùng phong cách sáng của `/ve-may-bay`: nền xanh trời, trắng, nút cam, điểm vàng của logo.

## Cách bán

Theo quyết định của chủ doanh nghiệp (29/11/2026): **showroom + nhận báo giá**. Không hiển thị giá, không thanh toán trực tuyến. Khách bấm "Nhận báo giá" (form, Zalo, hotline 0934 368 132). Lead đi qua `submitLeadAction` như các form khác, gắn `source = COMBO_SHOWROOM | TICKET_SHOWROOM` và tên sản phẩm trong `aiContext`.

Module đặt vé trực tuyến cũ (`modules/attraction-ticket`, `/ve-vui-choi/ket-qua/*`, `/ve-vui-choi/dat-doan`) vẫn giữ trong mã, chỉ không còn được trang công khai dùng.

## Đường dẫn

| Trang | URL |
| --- | --- |
| Danh sách | `/combo`, `/ve-vui-choi` (nhóm theo điểm đến, có neo `#cat-ba`...) |
| Theo điểm đến | `/combo/{diem-den}`, `/ve-vui-choi/{diem-den}` |
| Chi tiết | `/combo/{diem-den}/{san-pham}`, `/ve-vui-choi/{diem-den}/{san-pham}` |
| Cũ | `/combo/tat-ca`, `/ve-vui-choi/tat-ca` chuyển hướng 308 về trang danh sách |

SEO: metadata riêng từng trang, JSON-LD (TravelAgency, BreadcrumbList, ItemList, FAQPage, TouristTrip cho combo, TouristAttraction cho vé), sitemap liệt kê mọi trang điểm đến và chi tiết.

## Dữ liệu

- Dữ liệu mặc định trong mã: `lib/showroom/combo-catalog.ts`, `lib/showroom/ticket-catalog.ts`. Nội dung trang (hero, Hỏi đáp, các bước): `lib/showroom/page-content.ts`. Nguồn tham khảo: `lib/showroom/sources.ts`.
- Một schema chung `lib/showroom/schema.ts` kiểm tra cả dữ liệu mã và dữ liệu CMS.
- **CMS (Admin → Nội dung trang):** mỗi tab là một trang CMS (slug `combo`, `ve-vui-choi`). Sửa được toàn bộ: SEO, ảnh bìa, tiêu đề, lợi ích, quy trình, hỏi đáp, danh sách điểm đến và từng combo/khu vui chơi (tên, ảnh, logo, màu `theme`, điểm đến, nội dung, đường dẫn đặt vé `bookingPath` trên vevuichoi.vn). Thêm, sửa, xóa đều qua form; chưa xuất bản gì thì trang dùng dữ liệu mặc định trong code. Định nghĩa trang: `lib/showroom/cms-pages.ts` (gộp vào `CMS_PAGES` của trình sửa trang bằng `...SHOWROOM_CMS_PAGES`). Không cần biến môi trường hay migration.
  - Section `products`: mỗi block `config` là một sản phẩm (cùng dạng như file seed). Trùng `slug` thì thay thế, `slug` mới thì thêm.
  - Section `destinations`: tương tự cho điểm đến.
  - `{ "slug": "...", "remove": true }` để ẩn một mục.
  - Block sai định dạng bị bỏ qua và ghi cảnh báo, trang không bị lỗi.
  - Không cần thay đổi schema database.

## Thông tin cần chủ doanh nghiệp xác nhận

1. Có xuất hóa đơn VAT cho doanh nghiệp không (Hỏi đáp "Doanh nghiệp có lấy được hóa đơn không?" đang trả lời "Có").
2. Thời gian phản hồi báo giá "thường trong ngày, trong giờ làm việc".
3. Hình thức thanh toán: chuyển khoản hoặc tại văn phòng.
4. Zalo dùng `https://zalo.me/0934368132` (giống trang Vé máy bay).
5. Danh mục combo là gợi ý do Minh Việt thiết kế (thời lượng, thành phần). Chỉnh tự do.
6. Ảnh: chỉ dùng ảnh thật của địa điểm đã có trong `public/images`. Sản phẩm chưa có ảnh (show Đảo Xanh, VinWonders Vũ Yên, Bà Nà, Safari, Hà Nội...) hiện là ô minh họa; nên bổ sung ảnh thật của Minh Việt hoặc ảnh có bản quyền.

## Nguồn đã đối chiếu (29/11/2026)

- Sun World Hạ Long: https://sunworld.vn/en/ha-long/about-us ; Báo Đầu Tư 26/06/2016
- Cáp treo Cát Hải – Phù Long: Báo SGGP 06/06/2020 ; Sun World Cát Bà (08/2025, gồm lịch show Bản giao hưởng Đảo Xanh)
- Fansipan: https://sunworld.vn/en/fansipan/about-us
- Bà Nà Hills: Danang Fantasticity (08/2025) ; Sun World tin 26/02/2026 (Hòn Thơm, Bà Nà)
- VinWonders (Vũ Yên, Phú Quốc, Safari, Nha Trang, Wave Park Hà Nội): https://vinwonders.com/vi/about-us/ ; bài 20/04/2025
- Tuyến tham quan vịnh Hạ Long: Sun Paradise Land (01/10/2026) ; VinWonders (31/07/2025)

Giá vé công khai trong các nguồn này không được đưa lên trang vì thay đổi theo mùa và có nguồn đã cũ.

## Cập nhật 29/11/2026: Vé vui chơi chuyển sang vevuichoi.vn

- Tab Vé vui chơi là trang giới thiệu các khu vui chơi. Mọi nút "Đặt vé" mở `https://vevuichoi.vn` kèm UTM (`utm_source=minhviettravel.com`, `utm_medium=referral`, `utm_campaign=ve-vui-choi`, `utm_content=<vị trí nút>`), xem `lib/showroom/booking.ts`. Trang này không hiển thị giá và không có bộ đặt vé.
- Mỗi khu có màu riêng (`theme`), logo, ảnh chính, bộ ảnh và "Trải nghiệm không nên bỏ lỡ" trong `lib/showroom/ticket-media.ts`. Ảnh và logo lấy từ trang chính thức của Sun World và VinWonders (chủ doanh nghiệp xác nhận được phép dùng), tải thẳng từ CDN của hãng; mỗi ảnh có `fallbackSrc` cục bộ, ảnh lỗi sẽ tự thay hoặc ẩn đi.
- Đã thêm: Grand World Phú Quốc, VinWonders Nam Hội An, Sun World Bà Đen, Sun World Sầm Sơn, Sun World Vũng Tàu, Happy Land Mộc Châu; TTC World (Thung Lũng Tình Yêu, Tà Cú, TTC Mekong, Van Phong, Trảng Bàng Aqua Park, theo ttchospitality.vn); Circus Land NovaWorld Phan Thiết (theo báo chí 2022, novadreams.com.vn không đọc được nội dung). Florida Water Park chưa thêm vì chỉ có tin dự kiến mở cửa.
- Thứ tự điểm đến và các khu "nổi bật" (hero, khối lớn) đặt ở cuối `lib/showroom/ticket-catalog.ts`. CMS vẫn ghi đè được từng khu theo slug như trước.
