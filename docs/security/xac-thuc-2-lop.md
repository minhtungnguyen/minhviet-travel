# Xác thực 2 lớp cho /admin

Đăng nhập bằng mật khẩu, sau đó nhập mã 6 số (TOTP) từ Google Authenticator hoặc ứng dụng tương tự. Dùng Supabase Auth MFA; không có bảng mới, chỉ có hàm quyền trong `database/policies/0041_mfa_aal2_enforcement.sql`.

## Cách hoạt động

- Supabase ghi mức của phiên trong token: `aal1` (chỉ mật khẩu), `aal2` (đã nhập mã).
- Người đã bật mà phiên còn `aal1`: `proxy.ts` đưa `/admin/**` và `/reset-password` về `/xac-thuc-2-lop`; `resolveActor()` / `requireAuthenticatedUser()` trả `MFA_REQUIRED` (403) cho mọi API và server action.
- Trạng thái "đã bật" lấy từ `auth.getUser()` (Supabase xác nhận), không lấy từ cookie.
- Database cũng tự kiểm tra (policies 0041): phiên `aal1` của người đã bật 2 lớp không có quyền nhân viên nào, kể cả khi gọi thẳng API của Supabase. Phiên đó chỉ đọc được hồ sơ, vai trò của chính mình để màn hình nhập mã chạy được.
- Luật nằm ở `shared/auth/mfa.ts`; thao tác ở `app/xac-thuc-2-lop/actions.ts`; màn hình tự quản lý ở `/admin/bao-mat`.

## Biến `ADMIN_MFA_MODE`

| Giá trị | Ý nghĩa |
|---|---|
| trống / `required` | Mặc định. Nhóm bắt buộc (bảng dưới) phải bật mới vào được Admin; chưa bật thì được đưa tới màn hình quét QR. Người khác bật thì bị hỏi mã. |
| `optional` | Ai tự bật thì bị hỏi mã, người khác đăng nhập như cũ. |
| `off` | Máy chủ web không hỏi mã ai. Người đã bật 2 lớp vẫn không thấy dữ liệu vì database còn chặn, nên đây không phải đường cứu khi mất điện thoại. |

Nhóm bắt buộc:

| Theo | Ai |
|---|---|
| Vai trò | SUPER_ADMIN, ADMIN, CEO, MANAGER, SALES_MANAGER, OPS_MANAGER, CHIEF_ACCOUNTANT (`MFA_REQUIRED_ROLES`) |
| Chức vụ trong hồ sơ nhân viên | Cấp 1 của phòng (Trưởng phòng) hoặc tên bắt đầu bằng "Trưởng phòng", dù vai trò giống nhân viên trong phòng (`shared/auth/two-factor-policy.ts`) |

Trưởng phòng chưa được điền chức vụ trong hồ sơ và chỉ có vai trò thường thì hệ thống không nhận ra.

Đặt trong `~/shared/.env.production.local` trên VPS rồi `sudo systemctl restart minhviet-web`. Gõ sai giá trị thì coi như `required`.

Giai đoạn 1 (tự nguyện) chạy từ 22/12/2026; giai đoạn 2 (bắt buộc) sau khi chủ dự án xác nhận đăng nhập bằng mã thành công.

## Mất điện thoại

1. **Mã khôi phục**: hiện một lần khi bật. Mật khẩu + mã này gỡ 2 lớp để quét QR mới. Chỉ lưu bản băm SHA-256 trong `app_metadata.mfa_recovery` của Supabase Auth (chỉ service role ghi được); dùng xong bị xóa.
2. **SUPER_ADMIN khác**: Admin → Nhân viên → hồ sơ → "Đặt lại xác thực 2 lớp", bắt buộc ghi lý do. Không tự làm cho chính mình được.
3. **Người giữ tài khoản Supabase**: gỡ thiết bị MFA của người dùng trong Authentication → Users. Lần đăng nhập sau, web đưa tới màn hình quét QR mới.
4. **Database chặn nhầm**: chạy `database/production/rollback_policies_0041.sql`.

Mọi lần bật, tắt, dùng mã khôi phục, đặt lại đều ghi vào `audit_logs`; nhập sai ghi vào `security_events`.

## Giới hạn đã biết

- Tài khoản thuộc nhóm bắt buộc CHƯA bật 2 lớp: web bắt bật trước khi vào, nhưng database chưa chặn phiên chỉ có mật khẩu của người đó cho tới khi họ bật xong. Nên bật ngay sau khi được mời.
- Phiên `aal1` vẫn sửa được phần thông tin cá nhân của chính người đó (tên hiển thị, ảnh), không đụng được dữ liệu khác.
- Chạy lại policies 0001, 0007 hoặc 0022 sẽ bỏ mất điều kiện này; phải chạy lại 0041 sau đó.
- Duyệt bài qua Telegram không đi qua phiên đăng nhập nên không hỏi mã.
- Số lần thử mã do Supabase giới hạn.
