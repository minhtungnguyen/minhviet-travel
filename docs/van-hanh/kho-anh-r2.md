# Kho ảnh công khai trên Cloudflare R2

Ảnh công khai của Thư viện chuyển từ Supabase Storage sang R2 (chủ dự án duyệt thiết kế 29/12/2026). Khách xem ảnh ở `/kho-anh/<tên file>` trên chính website: máy chủ đọc R2, chưa có thì đọc Supabase. Kho R2 khóa kín, chỉ VPS giữ khóa. Tệp riêng tư vẫn ở Supabase (đợt 2).

## Ba mức

| Tệp `~/shared/.env.production.local` | Ảnh mới lưu ở | Link ảnh trên web | `/kho-anh/` đọc |
|---|---|---|---|
| Chưa có khóa R2 | Supabase | Supabase | Supabase |
| Có `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_PUBLIC_BUCKET` | Supabase | Supabase | R2, rồi Supabase |
| Có khóa **và** `MEDIA_STORE=r2` | R2 | `/kho-anh/` | R2, rồi Supabase |

Sửa tệp này xong phải chạy `sudo systemctl restart minhviet-web`.

## Trình tự (mỗi bước cần chủ dự án duyệt riêng)

Chạy trên VPS, user `minhviet`:

```bash
cd ~/current
R2="node --env-file=$HOME/shared/.env.production.local scripts/vps/r2/chep-anh.mjs"
$R2 kiem-tra     # khóa có dùng được không (ghi, đọc, xóa một tệp thử)
$R2 xem          # sẽ chép bao nhiêu, chưa chép gì
```

1. SQL `database/migrations/0076_media_library_r2_address.sql` (chỉ nới điều kiện kiểm tra, không sửa dữ liệu).
2. `$R2 chep`, rồi `$R2 doi-chieu`. Cả hai phải báo `Lỗi: 0`. Chạy lại được, không ghi đè, không xóa. Lần chép tải khoảng 0,65 GB từ Supabase, nên chỉ chạy khi dự án đã ở gói Pro.
3. Thêm dòng `MEDIA_STORE=r2`, khởi động lại web. Thử tải một ảnh trong Admin, mở một trang Tin tức. Sau đó chạy lại `chep` và `doi-chieu` để lấy nốt ảnh tải lên giữa chừng.
4. SQL `scripts/vps/r2/doi-dia-chi.sql` (sửa địa chỉ ảnh đã lưu trong dữ liệu, có cất bản cũ), rồi khởi động lại web.
5. Giữ ảnh trên Supabase ít nhất 30 ngày, và tới khi sao lưu hằng đêm đã lấy ảnh từ R2. Xóa là một lần duyệt riêng.

## Quay lại

1. `$R2 chep-nguoc`: đưa ảnh tải lên sau khi chuyển về Supabase.
2. SQL `scripts/vps/r2/quay-lai-dia-chi.sql` (nếu đã làm bước 4).
3. Xóa dòng `MEDIA_STORE=r2`, khởi động lại web. Giữ nguyên các khóa R2 để link `/kho-anh/` đã chia sẻ vẫn mở được.

## Khi R2 hỏng

Ảnh nào còn bản trên Supabase vẫn hiện bình thường. Nhật ký web có dòng `[kho-anh] R2 …`. Ảnh hay xem còn nằm sẵn trong kho ảnh nhẹ của VPS. Tải ảnh mới sẽ báo lỗi để nhân viên thử lại.
