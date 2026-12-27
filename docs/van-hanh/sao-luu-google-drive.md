# Sao lưu hằng đêm ra Google Drive

Giống cuối ngày photo sổ sách rồi gửi vào két ngân hàng: cửa hàng (VPS,
Supabase) có sự cố thì vẫn còn một bản ở nơi khác. Chủ dự án chọn hướng này
ngày 22/12/2026.

2:15 sáng mỗi ngày, crontab của `minhviet` trên VPS chạy
`scripts/vps/sao-luu/sao-luu.sh`. Script chỉ đọc database và ảnh, không sửa gì.
Không dùng lịch GitHub Actions vì hay trễ nhiều giờ.

## Có gì trên Google Drive

Thư mục `SAO-LUU-WEB-MINH-VIET` (script tự tạo):

| Thư mục | Nội dung | Giữ bao lâu |
|---|---|---|
| `hang-ngay/` | `minhviet-NĂM-THÁNG-NGÀY.7z`, **khóa mật khẩu** | 7 bản mới nhất |
| `hang-tuan/` | Bản Chủ nhật, **khóa mật khẩu** | 4 bản mới nhất |
| `anh-web/` | Ảnh vốn đã công khai trên web, không khóa | Luôn giống web |
| `anh-da-xoa/` | Ảnh bị xóa hoặc thay trong Admin, xếp theo ngày | 35 ngày |
| `ma-nguon/` | Mã nguồn kèm lịch sử (repo vốn công khai) | 2 bản mới nhất |

Trong tệp `.7z`: `database.dump` (toàn bộ nội dung web, khách, CRM, tài khoản
nhân viên), `tep-rieng/` (tệp nhà cung cấp trong kho riêng), cấu hình Nginx,
systemd, crontab và **tên** các biến môi trường. Giá trị khóa bí mật không được
sao lưu; khi dựng lại thì lấy từ Supabase, Resend, Telegram. Phiên đăng nhập
đang mở và mã dùng một lần cũng không chép.

Số bản được đếm theo tệp, không theo ngày: nếu sao lưu dừng một tháng thì các
bản tốt gần nhất vẫn còn.

## Tin Telegram (nhóm Vận hành, chưa có thì nhóm Lead)

- 🔴 mỗi khi lỗi, ghi rõ bước bị lỗi.
- 🟢 mỗi tuần một tin khi tốt. **Tuần nào không thấy tin 🟢 là sao lưu đã dừng.**

## Cài đặt (một lần)

Chủ dự án làm, mọi mật khẩu gõ thẳng trên VPS, không gửi qua chat:

1. Trên Google Cloud (đăng nhập bằng tài khoản Google dành cho sao lưu): tạo
   project, bật Google Drive API, tạo OAuth client loại **Desktop app**. Trang
   Branding điền trang chủ và trang chính sách bảo mật của web, để trống logo.
   Trang Audience phải bấm **Publish app**: để ở "Testing" thì Google thu quyền
   sau 7 ngày.
2. Từ máy tính Windows (đoạn `-L` để trang xin quyền của Google mở được):
   `ssh -L 53682:127.0.0.1:53682 -p 26266 minhviet@103.121.89.105`
3. `bash ~/current/scripts/vps/sao-luu/cai-dat.sh`: cài công cụ, hỏi mật khẩu,
   xin quyền Google, sao lưu lần đầu, thử khôi phục, rồi mới đặt lịch.

Quyền xin Google là `drive.file`: chỉ thấy tệp do chính công cụ này tạo. Vì vậy
đừng tự tạo sẵn thư mục, và đừng đổi sang OAuth client khác (client mới không
thấy tệp cũ, sẽ tạo một thư mục trùng tên).

## Việc hay gặp

| Cần làm | Lệnh trên VPS |
|---|---|
| Sao lưu ngay | `bash ~/current/scripts/vps/sao-luu/sao-luu.sh` |
| Thử khôi phục (nên làm mỗi quý) | `bash ~/current/scripts/vps/sao-luu/thu-khoi-phuc.sh` |
| Xem lỗi | `journalctl -t sao-luu -n 40` |
| Google thu quyền | `bash ~/current/scripts/vps/sao-luu/cai-dat.sh --noi-lai-google` (vào VPS bằng lệnh có `-L`) |
| Đổi mật khẩu database trên Supabase | xóa `~/shared/sao-luu/mat-khau-db`, chạy lại `cai-dat.sh` |
| Tạm dừng | `crontab -e`, thêm `#` trước dòng `sao-luu.sh` |

`thu-khoi-phuc.sh` lấy bản mới nhất từ Google Drive, mở khóa, nạp vào một
database tạm trên VPS, so số dòng từng bảng rồi xóa đi. Không đụng web thật.

Xem trên Windows: tải tệp `.7z`, mở bằng 7-Zip (7-zip.org), gõ mật khẩu.

## Khi phải khôi phục thật

Việc này thay đổi production: chỉ làm khi chủ dự án đồng ý, và sao lưu trạng
thái hiện tại trước.

- **Lỡ xóa vài bài viết hoặc khách:** nạp `database.dump` vào database tạm, lấy
  đúng các dòng cần rồi thêm lại. Không ghi đè cả database.
- **Mất một ảnh:** lấy trong `anh-web/` hoặc `anh-da-xoa/`, tải lên Supabase
  Storage đúng đường dẫn cũ.
- **Mất VPS:** Supabase còn nguyên, chỉ cần cài lại web trên máy mới.
- **Mất cả dự án Supabase:** tạo dự án mới (Postgres 17), nạp tài khoản nhân
  viên (`auth.users`, `auth.identities`) và schema `public` từ `database.dump`
  bằng `pg_restore`, tải lại ảnh, đổi khóa trong `~/shared/.env.production.local`.
  Nhân viên đăng nhập lại bằng mật khẩu cũ. Tình huống này **chưa diễn tập**:
  phần đã diễn tập là nạp vào một Postgres 17 trống.
