# Trang dịch vụ Vé máy bay (/ve-may-bay)

## Mục tiêu
Minh Việt bán vé máy bay trên website riêng **minhvietbooking.com**. Tab "Vé máy bay" trên minhviettravel.com là trang giới thiệu dịch vụ, tối ưu SEO bằng phần Hỏi đáp chi tiết, và chuyển mọi nhu cầu tìm/đặt vé sang minhvietbooking.com. Trang không hiển thị giá vé (giá chỉ có trên trang đặt vé).

## Thay đổi URL
| URL cũ | Xử lý |
|---|---|
| `/flights` (menu header, trang placeholder) | 308 vĩnh viễn → `/ve-may-bay` |
| `/ve-may-bay/tim-kiem` (luồng đặt vé mẫu) | 307 tạm thời → `https://minhvietbooking.com` |
| `/ve-may-bay/{chi-tiet,dat-ve,thanh-toan,thanh-cong,that-bai}/*` | 307 tạm thời → `/ve-may-bay` |
| `/cam-nang-bay/*` (link 404) | 307 tạm thời → `/ve-may-bay#hoi-dap` |

Code luồng đặt vé mẫu (components/flight/*, app/ve-may-bay/*/) vẫn giữ nguyên nhưng không còn truy cập được. Có thể xoá sau.

## Nội dung
- Nguồn nội dung: `lib/flight/flight-service-content.ts` (31 câu Hỏi đáp, 5 nhóm).
- FAQPage JSON-LD sinh từ đúng văn bản hiển thị: `components/seo/flight-service-json-ld.tsx`.
- Link sang minhvietbooking.com gắn UTM (`utm_source=minhviettravel.com&utm_campaign=ve-may-bay&utm_content=<vị trí>`).

## Câu trả lời cần doanh nghiệp xác nhận (`confirm: true`)
1. Hỗ trợ ngoài giờ hành chính qua 0934 368 132 (lấy từ "Giờ làm việc 24/7" trên minhvietbooking.com).
2. Giá hiển thị đã gồm thuế phí chưa (giá gợi ý chưa gồm thuế phí; tổng tiền ở bước xác nhận đã gồm).
3. Nội dung chuyển khoản: mã đơn hàng + số điện thoại.
4. Xuất hóa đơn công ty: chọn khi đặt vé, nhập MST.
5. Giấy tờ bay nội địa (CCCD / hộ chiếu / VNeID mức 2; trẻ dưới 14 tuổi dùng giấy khai sinh).
6. "Đang phục vụ hơn 50 doanh nghiệp" trong câu hỏi vé công tác.

## Việc còn lại
- Ảnh: ảnh lớn đầu trang là slider 1–5 ảnh, sửa ở Admin → Nội dung trang → "Vé máy bay" (lib/flight/flight-page-content.ts là bản mặc định); ảnh nhỏ chồng góc cũng sửa ở đó. Các ảnh khác trên trang vẫn nằm trong code.
- Thanh CTA mobile toàn trang (`components/site/mobile-cta.tsx`) đang gọi `tel:19001234` và `https://zalo.me` (lỗi có sẵn, không thuộc PR này).
- Google chỉ hiển thị rich result FAQ cho một số site chính phủ/y tế; FAQPage vẫn giúp máy tìm kiếm và AI hiểu nội dung, nhưng không nên kỳ vọng hiện khung FAQ trên kết quả Google.

## Sửa Hỏi đáp từ CMS (Admin → Hỏi đáp)
- Dùng bảng có sẵn `faq_categories` / `faqs` (migration 0009, RLS policies 0002, quyền `cms.faq.update`). Không cần migration mới.
- Mỗi trang sở hữu các nhóm có slug `<pageKey>--<nhóm>`, ví dụ `ve-may-bay--dat-ve`. Danh sách trang: `lib/faq/faq-pages.ts` (`FAQ_PAGES`).
- Trang công khai đọc qua `getPublicFaqGroups(pageKey)` (`lib/faq/public-faq.ts`, client anon không cookie nên trang vẫn tĩnh/ISR 5 phút). Trả `null` khi CMS trống hoặc lỗi → trang dùng nội dung trong mã.
- Admin: `/admin/cms/faqs`. Thêm/sửa/ẩn/xoá (ARCHIVED) câu hỏi, thêm/đổi tên/ẩn nhóm, đổi thứ tự. Mỗi thao tác ghi audit log và làm mới trang ngay.
- Nút "Nạp nội dung hiện có vào CMS" chép nội dung mặc định trong mã vào database đang kết nối (chỉ khi trang chưa có nhóm nào). Chưa chạy trên production.
- Thêm trang mới: thêm key vào `FAQ_PAGES` và nội dung mặc định vào `DEFAULT_CONTENT` trong `app/admin/cms/faqs/actions.ts`.
