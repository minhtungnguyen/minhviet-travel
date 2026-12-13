# Telegram: tách 2 nhóm (Lead và Vận hành)

Một con bot, hai nhóm chat. Giống một tổng đài có hai máy nhánh: khách gọi
thì đổ chuông phòng Kinh doanh, báo việc nội bộ thì đổ chuông phòng Vận hành.

| Nhóm | Biến trên máy chủ | Nhận tin gì |
|---|---|---|
| **Nhóm Lead** (Kinh doanh, CSKH) | `TELEGRAM_CHAT_ID` (đang dùng) | Khách mới để lại thông tin, nhắc khách sắp quá hạn (15 phút/lần), bản tin khách 7:30, giao khách, bình luận, đăng ký nhận tin |
| **Nhóm Vận hành** | `TELEGRAM_OPS_CHAT_ID` (mới) | Bản tin quy trình 7:30 (bài chờ duyệt, chờ đăng, bị trả lại, nhập AI chờ duyệt), cầu dao Nhập bằng AI ngắt (khóa API hỏng, sai mô hình, hết tín dụng; chỉ báo lần ngắt đầu tiên), lỗi hệ thống của Nhập bằng AI |

Chưa đặt `TELEGRAM_OPS_CHAT_ID` thì tin Vận hành vẫn gửi vào Nhóm Lead như cũ,
nên không mất tin nào.

## Các bước (anh tự làm, không gửi mã nào vào chat)

1. Trên Telegram tạo nhóm mới, ví dụ "Minh Việt - Vận hành".
2. Thêm con bot đang dùng cho nhóm khách vào nhóm mới (Add members → tìm tên bot).
3. Lấy mã nhóm (chat id):
   - Gửi một tin bất kỳ trong nhóm mới, ví dụ `/start`.
   - Mở trên trình duyệt: `https://api.telegram.org/bot<TOKEN>/getUpdates`
     (thay `<TOKEN>` bằng token bot, lấy trong file env trên VPS; không dán token vào chat).
   - Tìm đoạn `"chat":{"id":-100...,"title":"Minh Việt - Vận hành"}`. Số âm đó là mã nhóm.
4. Trên VPS (user `minhviet`):
   ```bash
   nano ~/shared/.env.production.local
   # thêm một dòng:
   TELEGRAM_OPS_CHAT_ID=-100xxxxxxxxxx
   sudo systemctl restart minhviet-web
   ```
5. Kiểm tra: sáng hôm sau lúc 7:30 bản tin quy trình vào nhóm Vận hành (nếu có việc).
   Kết quả chạy 7:30 (log crontab) có dòng `"opsGroupSeparate":true` khi máy chủ đã nhận biến mới.
   Không nên gọi tay đường dẫn nhắc việc để thử, vì nó gửi lại bản tin khách và email cho nhân viên.

## Gỡ ra

Xóa dòng `TELEGRAM_OPS_CHAT_ID=...` rồi `sudo systemctl restart minhviet-web`:
mọi tin quay về Nhóm Lead.
