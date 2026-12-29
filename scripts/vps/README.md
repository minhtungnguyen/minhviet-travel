# Chạy web trên VPS BKNS

Từ 09/12/2026 web chạy trên VPS BKNS (Ubuntu 24.04) thay cho Vercel.

- Tự động: mỗi lần merge vào `main`, workflow `.github/workflows/deploy-vps.yml`
  SSH vào VPS và chạy `scripts/vps/deploy.sh`. Xem kết quả ở tab **Actions → Deploy VPS**.
- Bằng tay (trên VPS, user `minhviet`):
  `cd ~/app && git pull && bash scripts/vps/deploy.sh`
- Quay lại bản trước: `ls -dt ~/releases/*/`, rồi
  `ln -sfn <thư mục bản cũ> ~/current && sudo systemctl restart minhviet-web`.
- Khóa bí mật: `~/shared/.env.production.local` (chmod 600), không nằm trong git.
- Telegram 2 nhóm (Lead / Vận hành, biến `TELEGRAM_OPS_CHAT_ID`): xem `docs/van-hanh/telegram-hai-nhom.md`.
- Nút "Đăng lên Fanpage" (biến `FACEBOOK_PAGE_ID`, `FACEBOOK_PAGE_ACCESS_TOKEN`): `node ~/current/scripts/vps/noi-fanpage.mjs`, xem `docs/van-hanh/noi-fanpage.md`.
- Số chỗ combo: crontab của `minhviet` chạy `scripts/vps/doc-gia-combo.sh` mỗi 15 phút (`deploy.sh` tự thêm).
  Xem: `crontab -l`, lỗi nếu có: `journalctl -t doc-gia-combo -n 20`.
- Danh sách lịch chạy: `lib/ai-hub/schedules.json` (giờ Việt Nam). Mỗi lần deploy, `scripts/vps/cai-lich.mjs`
  chép danh sách vào crontab; chỉ động vào dòng có đuôi `# mv:<tên>`, dòng đặt tay giữ nguyên. Đổi giờ hoặc
  thêm lịch: sửa file đó, đừng sửa crontab. GitHub Actions chỉ gọi dự phòng.
  Lỗi nếu có: `journalctl -t nhac-viec-sap-han -t tro-ly-truyen-thong -t tinh-nhan-san-pham -n 20`.
- Dịch vụ: systemd `minhviet-web` (next start, 127.0.0.1:3000), Nginx + Let's Encrypt (certbot tự gia hạn).
- Cấu hình Nginx đi kèm code: `scripts/vps/nginx/minhviet-proxy-buffers.conf`, `deploy.sh` chép vào `/etc/nginx/conf.d/`.
  Đăng nhập báo "Có lỗi xảy ra" dù đúng mật khẩu: `sudo grep "too big header" /var/log/nginx/error.log | tail`.
