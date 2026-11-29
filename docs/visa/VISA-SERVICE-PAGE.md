# Trang Visa và Bảo hiểm du lịch (giao diện sáng)

Cập nhật: 29/11/2026

## Cấu trúc

| Trang | Nội dung | File nội dung |
|---|---|---|
| `/visa` | Hero, điểm nổi bật, Minh Việt hỗ trợ gì, quy trình 5 bước, checklist chung, hồ sơ 8 nước (có nguồn chính thức), form Nhận tư vấn, 18 hỏi đáp, gợi ý dịch vụ đi kèm, CTA cuối | `lib/visa/visa-service-content.ts` |
| `/insurance` | Hero, vì sao nên mua, máy tính phí + form, quy trình mua 4 bước, bồi thường 3 bước, quyền lợi nổi bật, bảng so sánh, 16 hỏi đáp, bài kiến thức, CTA cuối | `lib/insurance/insurance-content-seed.ts`, `lib/insurance/insurance-service-content.ts` |
| `/insurance/kien-thuc/*` | Không đổi URL, không đổi nội dung | `lib/insurance/insurance-articles-seed.ts` |

Thành phần dùng chung: `components/service-page/` (cùng phong cách trang `/ve-may-bay`).

Hỏi đáp của cả hai trang sửa được trong Admin → Hỏi đáp (khóa trang `visa`, `insurance`). Khi CMS chưa có dữ liệu, trang dùng nội dung trong code. Nút "Nạp nội dung hiện có vào CMS" nạp đúng nội dung này. FAQPage JSON-LD luôn lấy cùng nội dung đang hiển thị.

## Nguồn đã đọc (29/11/2026)

| Nước | Nguồn | Đã đọc được |
|---|---|---|
| Schengen | home-affairs.ec.europa.eu: Applying for a Schengen visa | Có: lệ phí 90/45 EUR, nộp 6 tháng đến 15 ngày trước, xét 15 ngày (tối đa 45), nước nộp, vân tay, hộ chiếu còn hạn 3 tháng sau ngày rời |
| Schengen | Quy định (EC) 810/2009 Điều 15 | Mức bảo hiểm tối thiểu 30.000 EUR (văn bản luật) |
| Đài Loan | roc-taiwan.org: Thủ tục xin visa du lịch Đài Loan (TECO Hà Nội, 03/2026) | Có: danh mục giấy tờ, 50 USD/5 ngày, 75 USD/2 ngày, visa 3 tháng, lưu trú 14 ngày, diện online qua Sở Di dân |
| Anh | gov.uk check-uk-visa (Việt Nam, du lịch) | Có: cần Standard Visitor visa |
| Úc | Cao ủy Úc: nộp Visitor visa 600 online qua ImmiAccount | Có (cơ chế chung) |
| Trung Quốc | visaforchina.cn (Hà Nội, Đà Nẵng, TP.HCM) | Có: địa điểm, số điện thoại Hà Nội. Danh mục giấy tờ chưa đọc được |
| Nhật Bản | vn.emb-japan.go.jp: Về việc đơn giản thủ tục xin visa | Có: diện giản lược. Thủ tục du lịch thông thường chưa đọc được |
| Hàn Quốc | overseas.mofa.go.kr | Không đọc được (trang chặn đọc tự động) |
| Hoa Kỳ | travel.state.gov, ustraveldocs.com | Không đọc được (trang chặn đọc tự động) |

## Cần Minh Việt xác nhận trước khi chạy thật

Các nước có `confirm: true` trong `lib/visa/visa-service-content.ts`:

1. **Phạm vi dịch vụ**: Minh Việt có nhận làm visa cho cả 8 nước không? Nước nào không làm thì xóa khỏi `visaCountries`.
2. **Hàn Quốc**: nộp qua KVAC theo khu vực cư trú; danh mục giấy tờ tham khảo.
3. **Nhật Bản**: hồ sơ du lịch nộp qua cơ quan ủy thác do Đại sứ quán chỉ định. Minh Việt có phải đơn vị ủy thác không? Nếu không, cách Minh Việt hỗ trợ khách là gì.
4. **Trung Quốc**: danh mục giấy tờ visa L.
5. **Anh**: "nộp sớm tới 3 tháng" lấy từ thông báo cũ của GOV.UK.
6. **Hoa Kỳ**: quy trình DS-160, phỏng vấn tại Hà Nội và TP.HCM.
7. **Úc**: danh mục giấy tờ tham khảo.
8. **ASEAN miễn thị thực**: câu trả lời không ghi số ngày cụ thể từng nước.

Bảo hiểm:

9. Bỏ câu "hơn 190 quốc gia" vì tờ rơi DBV không có.
10. Bỏ câu "Đối tác bảo hiểm chính thức của Minh Việt Travel". Nếu có hợp đồng đại lý chính thức với DBV, có thể ghi lại.
11. Bìa tờ rơi ghi "phí từ 160.000 đồng", bảng phí bên trong có mức 140.000đ (Đông Nam Á, 1 đến 5 ngày, gói A). Trang dùng 140.000đ kèm điều kiện.
12. Bìa tờ rơi ghi "quyền lợi lên đến 2.500.000.000 đồng", bảng quyền lợi ghi tổng hạn mức gói C là 2.000.000.000 đồng. Trang dùng "chi phí y tế đến 2 tỷ đồng".
13. Bài "Bảo hiểm du lịch xin visa Schengen" ghi giấy chứng nhận bằng tiếng Anh: cần xác nhận với DBV.

## Đã sửa thêm

- Ô "Nhu cầu quan tâm" trong form tư vấn hiển thị mã (`insurance`, `visa`) thay vì tên dịch vụ. Đã sửa ở `components/homepage/lead-form.tsx`, áp dụng cho mọi form.
- Sitemap cho `/insurance` và bài kiến thức do PR Content Hub (#6) đảm nhận, PR này không sửa sitemap.
- Ảnh: chỉ dùng ảnh có sẵn trong thư viện của website (`public/`). Trung Quốc, Đài Loan, Anh chưa có ảnh nên dùng thẻ minh họa màu; khi có ảnh, thêm trường `image` trong `lib/visa/visa-service-content.ts`.

## Cập nhật 29/11/2026: danh mục đầy đủ

Minh Việt xác nhận:
- Làm visa hơn 30 quốc gia qua đối tác tuyến trên. Danh mục ở `lib/visa/visa-catalog.ts`, hiển thị ở mục "Tất cả visa Minh Việt nhận làm" (lọc theo khu vực, tìm theo tên nước).
- Nhật Bản: Minh Việt nhận làm; trang không nói Minh Việt là đơn vị được Đại sứ quán ủy thác (điểm 3 ở trên đã xử lý).
- Bảo hiểm: Minh Việt có hợp đồng đại lý, trang ghi "Đại lý chính thức Bảo hiểm DBV" (điểm 10 đã xử lý). Cần xác nhận đúng là hợp đồng với DBV.

Quy tắc bắt buộc: **không** đưa giá đại lý/CTV, tên hay logo đối tác lên website. Danh mục chỉ giữ loại visa, thời hạn lưu trú, thời gian xét dự kiến và nơi nộp; khách bấm "Nhận báo giá".

Dịch vụ cho người nước ngoài (e-visa Việt Nam, miễn thị thực 5 năm, thẻ tạm trú, gia hạn, visa run, fast track) đang chỉ liệt kê tên và mô tả ngắn; cần Minh Việt xác nhận đúng phạm vi.

## Cập nhật 29/11/2026: sửa danh mục trong Admin

Minh Việt xác nhận: có hợp đồng đại lý với DBV; đối tác nhận hết các dịch vụ cho người nước ngoài. Quy tắc chung: mọi nội dung hiện trên web phải sửa được trong CMS.

- Admin → **Danh mục visa** (`/admin/cms/visa`): thêm, sửa, ẩn/hiện, sắp xếp, xóa khỏi danh mục từng nước và từng dịch vụ cho người nước ngoài. Lần đầu bấm "Nạp danh mục hiện có vào CMS" để chép 32 nước + 4 dịch vụ trong code vào bảng.
- Quyền: dùng quyền CMS có sẵn. `cms.page.update` (Marketing, Admin) được sửa; `cms.page.read` chỉ xem. Không cần thêm quyền mới.
- Form từ chối nội dung có dạng giá tiền (USD, $, đ, triệu, k...), để giá đại lý không lọt lên web.
- Bảng: `database/migrations/0025_visa_catalog.sql`, quyền: `database/policies/0013_visa_catalog_policies.sql`. Kiểm thử: `scripts/db/test-visa-catalog.sh` (Postgres tạm, 11 kiểm thử).
- **Chưa chạy trên Supabase production.** Chạy cùng các bảng khác khi deploy, sau khi được duyệt. Trước khi chạy, trang /visa vẫn dùng danh mục trong `lib/visa/visa-catalog.ts`; sau khi chạy mà chưa nạp, trang cũng vẫn dùng danh mục đó.

## Toàn bộ chữ và ảnh của hai trang (29/11/2026)

Mọi chữ và ảnh trên /visa và /insurance giờ nằm trong một bộ nội dung có kiểm tra (Zod), mỗi khóa cấp 1 là một khối trang:
- Visa: `lib/visa/visa-page-content.ts` (seo, hero, highlights, scope, process, countries, catalog, supportServices, asean, consultation, faq, crossSell, finalCta), đọc qua `getVisaPageContent()`.
- Bảo hiểm: `lib/insurance/insurance-content-seed.ts` + `insurance-schema.ts` (thêm zones, calculator, process, benefits, compare, faqSection, articles; ảnh thẻ "Vì sao nên mua"), đọc qua `getInsuranceLandingContent()`.
- Ảnh là trường `{ src, alt }`; ô chọn ảnh từ thư viện Media sẽ ghi vào đây.

Bước cuối do luồng "Rà soát nội dung web sửa được từ CMS" làm: trình sửa trang dạng ô nhập dùng chung (cms_pages slug `visa`, `insurance`, mỗi khối một section). Khi xong chỉ cần đổi thân hai hàm trên sang `getCmsPageContent(...)`. Khối nào chưa sửa hoặc sửa sai thì trang dùng nội dung trong code.

Còn cố định trong code (không phải nội dung): nhãn ô nhập của máy tính phí, màu, biểu tượng, bố cục. Hotline/địa chỉ do PR "Thông tin công ty" chuyển sang Cài đặt.
