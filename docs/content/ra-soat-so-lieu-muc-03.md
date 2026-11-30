# Rà soát số liệu và nội dung (brief trang chủ, mục 03)

Ngày rà soát: 30/11/2026. Số liệu được giữ (Minh Việt đã xác nhận): công ty thành lập 18/11/2013; thương hiệu Minh Việt Travel từ năm 2022; trên 50 khách hàng doanh nghiệp; 20 – 300 khách mỗi đoàn; điều hành 24/7.

| Chỗ | Nội dung cũ | Xử lý | Sửa ở đâu |
|---|---|---|---|
| Trang chủ, dải số liệu | 50+, **10K+ lượt khách**, **150+ đối tác** (đếm từ 0) | 50+ khách hàng doanh nghiệp · 20 – 300 khách mỗi đoàn · 24/7 điều hành; hiện số cuối ngay, không đếm | Admin → Nội dung trang → Trang chủ → Dải số liệu & đối tác |
| Trang chủ, khối Doanh nghiệp & MICE | **30+ chương trình MICE**; "theo chuẩn tổ chức quốc tế" | 20 – 300 khách mỗi đoàn; câu chữ trung tính | Trang chủ → Doanh nghiệp & MICE |
| Trang chủ, "Những việc Minh Việt đã làm" | **Ký kết chiến lược với liên minh KCN phía Bắc** (18.06.2026, "hàng chục nghìn lao động"); "1.200 khách tại Nhật"; thông điệp Ban điều hành chưa duyệt; link 404 | 3 thẻ từ dữ kiện đã xác nhận + ảnh thật trong hồ sơ năng lực; bỏ ngày giả | Trang chủ → Thương hiệu & tin tức |
| Trang chủ, tour ghép | Lịch khởi hành 07–08/2026 (đã qua), số chỗ, giá ước tính | Bỏ lịch và giá; thẻ hiện "Lịch khởi hành đang được cập nhật" và "Liên hệ báo giá" | Trang chủ → Hành trình nổi bật (giá, lịch thêm lại được) |
| Trang chủ, điểm đến | "24 / 20 / 16 / 12 / 18 / 52 hành trình" | Bỏ số; chỉ hiện khi nhập trong Admin | Trang chủ → Điểm đến |
| /tours, /tour/[slug] | Ngày đi 07/2026, "Còn N chỗ", sao 4.7–5.0, "Bán chạy", giá, điểm đi | Bỏ toàn bộ; "Liên hệ báo giá"; tình trạng "Chờ xác nhận" | Còn trong code (lib/site-data.ts), chờ mục 16 |
| Giới thiệu, "Vì sao chọn" | 10K+, 150+ (đếm từ 0, lấy Cài đặt → stats) | Cùng số liệu với trang chủ + năm 2013; tiêu đề/mô tả vào CMS | Giới thiệu → Vì sao chọn Minh Việt |
| Giới thiệu, Tầm nhìn | "hàng đầu Việt Nam" | Theo hồ sơ năng lực (Hải Phòng) | Giới thiệu → Sứ mệnh, tầm nhìn |
| /tour-thiet-ke | "đoàn hàng nghìn khách"; "20 hay 2.000 người"; "100–500 người"; ảnh stock "Ký kết hợp tác chiến lược" | 20 – 300 khách; ảnh thật từ hồ sơ năng lực | Còn trong code |
| SEO mặc định (layout) | "trải nghiệm sang trọng, ứng dụng AI" | Lấy theo SEO trang chủ trong CMS | Trang chủ → SEO |
| JSON-LD tour | Offer có giá demo | Không xuất Offer khi chưa có giá | Tự động |
| Code thừa | app-phone (10K+), experiences, brandStories, whyStats… | Xoá | — |

Giữ nguyên (có nguồn): "Hơn 30 quốc gia" ở trang Visa (danh mục 33 nước của đối tác); số liệu về công viên, khách sạn (số phòng, diện tích) là thông tin của bên thứ ba; tin tức Minh Việt (sự kiện 23–27/11/2026 đã đăng).

Còn cần xác nhận: xem mô tả PR.
