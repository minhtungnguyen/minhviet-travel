# Cài khóa Claude API cho "Nhập bằng AI" (chủ dự án tự làm)

Khóa API giống chìa khóa két: ai cầm được là tiêu tiền của công ty. Vì vậy **chỉ chủ dự án** tạo khóa, dán thẳng vào máy chủ, và **không gửi khóa qua chat, Zalo, email hay ảnh chụp màn hình**. Claude không bao giờ cần xem khóa.

Mất khoảng 10 phút. Cần: tài khoản Claude Console (đã có), máy tính có PuTTY/Terminal để vào VPS như lúc chuyển web.

## Bước 1. Tạo "workspace" riêng có hạn mức 20 USD/tháng

Workspace là một "ví con": khóa nằm trong ví nào thì chỉ tiêu được tiền trong hạn mức của ví đó.

1. Vào https://platform.claude.com và đăng nhập.
2. Vào **Settings → Workspaces → Create workspace**. Đặt tên: `Minh Viet Web - AI Import`.
3. Mở workspace vừa tạo → mục **Limits** (hạn mức) → đặt **Spend limit = 20 USD / tháng**. Lưu.
4. Kiểm tra **Settings → Billing**: tài khoản cần có tiền nạp trước (credit). Nạp 20 USD là đủ cho tháng đầu (ước tính 1 file Word tour ≈ 0,1–0,2 USD với Claude Sonnet 5.5).

## Bước 2. Tạo khóa API trong workspace đó

1. **Settings → API keys → Create key**.
2. Chọn workspace **Minh Viet Web - AI Import** (quan trọng: không để ở "Default").
3. Tên khóa: `vps-bkns-ai-import`. Bấm tạo.
4. Bấm **Copy**. Khóa chỉ hiện **một lần**, bắt đầu bằng `sk-ant-`. Chưa dán vào đâu khác ngoài bước 3 bên dưới.

## Bước 3. Dán khóa vào máy chủ

1. Mở PuTTY/Terminal, vào VPS như mọi lần (tài khoản `minhviet`, cổng 26266).
2. Mở file khóa bí mật của web:

   ```
   nano ~/shared/.env.production.local
   ```

3. Dùng phím mũi tên xuống **cuối file**, thêm 3 dòng (dòng đầu dán khóa vừa copy, bấm chuột phải trong PuTTY để dán):

   ```
   ANTHROPIC_API_KEY=sk-ant-...dán-khóa-vào-đây...
   AI_IMPORT_MODEL=claude-sonnet-5-5
   AI_IMPORT_MONTHLY_BUDGET_USD=20
   ```

4. Lưu: bấm `Ctrl+O`, `Enter`, rồi thoát `Ctrl+X`.
5. Khóa quyền đọc file và khởi động lại web:

   ```
   chmod 600 ~/shared/.env.production.local
   sudo systemctl restart minhviet-web
   ```

6. Kiểm tra (lệnh này chỉ đếm, KHÔNG in khóa ra màn hình), kết quả phải là `1`:

   ```
   grep -c '^ANTHROPIC_API_KEY=sk-ant-' ~/shared/.env.production.local
   ```

Nếu muốn, nhắn cho Claude kết quả của lệnh số 6 (chỉ con số), **không** gửi nội dung file.

## Bước 4. Thử

Vào **Admin → Nhập bằng AI**. Khung "Máy chủ chưa có khóa" phải biến mất, thay bằng ô "Tải chương trình tour mới". Tải 1 file Word tour, đợi 1–3 phút, trạng thái chuyển sang **Chờ duyệt**.

## Khi cần

- **Lộ khóa** (lỡ gửi đi, lỡ chụp màn hình): vào Console → API keys → bấm **Disable/Delete** khóa đó, tạo khóa mới, làm lại bước 3.
- **Đổi hạn mức**: sửa trong Console (bước 1.3) VÀ sửa số `AI_IMPORT_MONTHLY_BUDGET_USD` trên máy chủ rồi `sudo systemctl restart minhviet-web`. Web tự dừng nhận file mới khi chi phí ghi nhận trong tháng chạm số này; Console là lớp chặn thứ hai.
- **Tắt AI Import**: xóa dòng `ANTHROPIC_API_KEY=...` rồi restart. Trang vẫn mở được, chỉ không nhận file mới.
- Mỗi lần deploy web mới, file `~/shared/.env.production.local` được giữ nguyên, không phải dán lại.
