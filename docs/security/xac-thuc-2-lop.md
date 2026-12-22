# Xác thực 2 lớp cho /admin

Đăng nhập bằng mật khẩu, sau đó nhập mã 6 số (TOTP) từ Google Authenticator hoặc ứng dụng tương tự. Dùng Supabase Auth MFA, không có bảng hay migration mới.

## Cách hoạt động

- Supabase ghi mức của phiên trong token: `aal1` (chỉ mật khẩu), `aal2` (đã nhập mã).
- Người đã bật mà phiên còn `aal1`: `proxy.ts` đưa `/admin/**` và `/reset-password` về `/xac-thuc-2-lop`; `resolveActor()` / `requireAuthenticatedUser()` trả `MFA_REQUIRED` (403) cho mọi API và server action.
- Trạng thái "đã bật" lấy từ `auth.getUser()` (Supabase xác nhận), không lấy từ cookie.
- Luật nằm ở `shared/auth/mfa.ts`; thao tác ở `app/xac-thuc-2-lop/actions.ts`; màn hình tự quản lý ở `/admin/bao-mat`.

## Hai giai đoạn: biến `ADMIN_MFA_MODE`

| Giá trị | Ý nghĩa |
|---|---|
| trống / `optional` | Mặc định. Ai tự bật thì bị hỏi mã, người khác đăng nhập như cũ. |
| `required` | SUPER_ADMIN và ADMIN phải bật mới vào được Admin. |
| `off` | Công tắc khẩn: không hỏi mã ai. Bật xong việc phải bỏ ngay. |

Đặt trong `~/shared/.env.production.local` trên VPS rồi `sudo systemctl restart minhviet-web`. Gõ sai giá trị thì coi như `optional`.

Chỉ chuyển sang `required` sau khi chủ dự án xác nhận đã đăng xuất, đăng nhập lại bằng mã thành công.

## Mất điện thoại

1. **Mã khôi phục**: hiện một lần khi bật. Mật khẩu + mã này gỡ 2 lớp để quét QR mới. Chỉ lưu bản băm SHA-256 trong `app_metadata.mfa_recovery` của Supabase Auth (chỉ service role ghi được); dùng xong bị xóa.
2. **SUPER_ADMIN khác**: Admin → Nhân viên → hồ sơ → "Đặt lại xác thực 2 lớp", bắt buộc ghi lý do. Không tự làm cho chính mình được.
3. **Người giữ VPS**: `ADMIN_MFA_MODE=off`, đăng nhập, vào Bảo mật để tạo lại, rồi bỏ dòng đó.
4. **Người giữ tài khoản Supabase**: gỡ thiết bị MFA của người dùng trong Authentication → Users.

Mọi lần bật, tắt, dùng mã khôi phục, đặt lại đều ghi vào `audit_logs`; nhập sai ghi vào `security_events`.

## Giới hạn đã biết

- Lớp chặn hiện ở máy chủ web. Người có mật khẩu và gọi thẳng API của Supabase (khóa anon là công khai) vẫn có phiên `aal1` với quyền RLS của tài khoản. Muốn chặn cả đường này phải thêm điều kiện `aal2` vào các hàm quyền trong database (`auth_has_permission`, `auth_is_active_account`...): việc của giai đoạn 2, cần SQL và duyệt riêng.
- Duyệt bài qua Telegram không đi qua phiên đăng nhập nên không hỏi mã.
- Số lần thử mã do Supabase giới hạn.
