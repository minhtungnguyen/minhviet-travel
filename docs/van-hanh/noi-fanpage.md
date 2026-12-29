# Nối Fanpage để đăng bài ngay trong Telegram

Sau khi nối, bài Facebook trong tin nhắc Telegram có thêm nút **📤 Đăng lên Fanpage**.
Bấm nút thì bài lên Page và hệ thống tự ghi nhận kèm link. Không ai bấm thì không có gì được đăng.
Zalo, Google Business và TikTok vẫn đăng tay.

Ví dụ dễ hình dung: ứng dụng Meta là thẻ nhân viên của trang web. Thẻ chỉ mở được đúng một cửa
(Page thử), do anh/chị phát, và thu lại lúc nào cũng được.

Các tên nút của Facebook có thể đổi. Thấy khác thì dừng và hỏi lại, đừng đoán.

## Trước khi làm

- Dùng tài khoản Facebook đang quản trị Page, đã bật xác thực 2 lớp.
- Chọn **một** Page để thử 7 ngày, nên là Page ít người theo dõi.
- Page nằm trong tài khoản doanh nghiệp (Meta Business Suite) thì cần thêm quyền `business_management`
  ở phần 1 và phần 2, và chọn cả doanh nghiệp khi Facebook hỏi.
- Đã có sẵn ứng dụng loại Kinh doanh đang **Live** thì dùng lại, bỏ qua phần 1. Khi đó giữ nguyên các Page
  đang được chọn, không bấm **Đặt lại** App Secret, và để **Yêu cầu khóa ứng dụng** ở trạng thái tắt.
- Không gửi App Secret hay mã truy cập vào chat, email hoặc Telegram.

## Phần 1. Tạo ứng dụng trên Facebook (một lần)

1. Mở https://developers.facebook.com/apps , đăng nhập, bấm **Create app** (Tạo ứng dụng).
2. Tên ứng dụng: `Minh Viet Dang Bai`. Email liên hệ: email công ty.
3. Chọn mục đích sử dụng **Manage everything on your Page** (Quản lý mọi thứ trên Trang).
   Khi được hỏi về hồ sơ doanh nghiệp (business portfolio), có thể chọn chưa kết nối.
4. Vào mục đích sử dụng đó, phần quyền, bấm **Add** cho đủ bốn quyền:
   `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `pages_read_user_content`.
5. Vào **App settings → Basic**, điền rồi lưu:
   - Privacy Policy URL: `https://www.minhviettravel.com/chinh-sach-bao-mat`
   - Terms of Service URL: `https://www.minhviettravel.com/dieu-khoan`
   - User data deletion: `https://www.minhviettravel.com/chinh-sach-bao-mat`
   - Biểu tượng (logo vuông, từ 512×512) và hạng mục ứng dụng.
6. Bấm **Publish** (Xuất bản) ở cột trái để ứng dụng sang trạng thái **Live**.
   Bước này bắt buộc: bài đăng khi ứng dụng còn ở chế độ phát triển thì khách không nhìn thấy.
   Nếu Facebook đòi **App Review**, **Advanced Access** hoặc **Business Verification** thì dừng lại và báo.
   Tài liệu Meta không nói rõ việc tự đăng lên Page của mình có được miễn xét duyệt hay không.

## Phần 2. Lấy mã truy cập

1. Mở https://developers.facebook.com/tools/explorer
2. Ô **Meta App**: chọn ứng dụng vừa tạo. Ô **User or Page**: chọn **Get User Access Token**.
3. Tick đủ bốn quyền ở trên, bấm **Generate Access Token**. Khi Facebook hỏi, chọn Page thử.
4. Giữ trang này mở. Mã chỉ sống khoảng một đến hai giờ, làm tiếp phần 3 ngay.

## Phần 3. Nối trên máy chủ

```bash
ssh -p 26266 minhviet@103.121.89.105
node ~/current/scripts/vps/noi-fanpage.mjs
```

Máy hỏi lần lượt App ID, App Secret (cả hai ở **App settings → Basic**) và mã truy cập ở phần 2.
Chữ không hiện khi dán: dán một lần rồi bấm Enter, máy báo đã nhận bao nhiêu ký tự.
Chọn số của Page, hoặc dán ID của Page nếu danh sách không có (ID xem ở trang Page → Giới thiệu →
Tính minh bạch của Trang). Thấy "Đã nối với Page …" thì chạy:

```bash
sudo systemctl restart minhviet-web
```

Lệnh này không đăng bài, không lưu App Secret, không in chìa khóa ra màn hình.

## Phần 4. Đăng bài đầu tiên

1. Đợi tin nhắc 08:00, hoặc bấm **Đăng ngay** một bài nháp AI để nhận bài mạng xã hội.
   Tin gửi trước lúc nối không có nút mới.
2. Dưới bài Facebook bấm **📤 Đăng lên Fanpage**. Vài giây sau có tin trả lời kèm link.
3. Mở link đó trong **cửa sổ ẩn danh**. Thấy bài và ảnh là khách cũng thấy.
   Nếu cửa sổ ẩn danh không thấy bài: ứng dụng chưa Live, xem lại bước 6 phần 1.

## Khi có lỗi

| Tin nhắn | Việc cần làm |
|---|---|
| "cần nối lại" (nhóm Vận hành cũng nhận báo) | Làm lại phần 2 và 3. Hay gặp sau khi đổi mật khẩu Facebook, mất quyền quản trị Page hoặc gỡ ứng dụng. |
| "chưa biết bài đã lên hay chưa" | Đợi 2 phút rồi bấm lại. Hệ thống xem 50 bài gần nhất trên Page trước, có rồi thì chỉ ghi nhận. |
| "Facebook từ chối" | Đọc lý do trong tin, đăng tay rồi bấm **Đã đăng**. |
| "hệ thống chưa ghi nhận được" | Bài đã lên. Chỉ bấm **Đã đăng**, không đăng lại. |

Kiểm tra kết nối bất cứ lúc nào, không đăng gì: `node ~/current/scripts/vps/noi-fanpage.mjs --thu`

## Tắt

- Tắt nhanh: Admin → Nội dung trang → Chia sẻ mạng xã hội, tắt mục nút Đăng lên Fanpage, rồi xuất bản.
- Gỡ hẳn: `node ~/current/scripts/vps/noi-fanpage.mjs --go`, khởi động lại web, rồi gỡ ứng dụng trong
  phần cài đặt Facebook của tài khoản.
- Bài đã đăng thì xóa trên Facebook. Hệ thống không xóa bài trên Page.
