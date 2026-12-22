#!/usr/bin/env bash
# One-time setup of the nightly backup, run by the owner on the VPS as user
# minhviet. Asks for each secret on the VPS itself (nothing shows while
# typing) and stores it in ~/shared/sao-luu, readable by this user only.
# Safe to run again: finished steps are skipped. Run it again when Google
# asks for permission once more.
#
#   bash ~/current/scripts/vps/sao-luu/cai-dat.sh
#   bash ~/current/scripts/vps/sao-luu/cai-dat.sh --noi-lai-google
set -euo pipefail
. "$(dirname "$(readlink -f "$0")")/chung.sh"

[ "$(id -u)" -ne 0 ] || { echo "Hãy chạy bằng tài khoản minhviet, không chạy bằng root."; exit 1; }
[ -f "$ENV_FILE" ] || { echo "Không thấy $ENV_FILE"; exit 1; }
mkdir -p "$CFG"; chmod 700 "$CFG"

echo; echo "=== 1/6. Cài công cụ ==="
# No full-screen questions about restarting services in the middle.
apt_get() { sudo env DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=l apt-get "$@"; }
if ! command -v 7z >/dev/null; then apt_get update -q; apt_get install -y -q 7zip; fi
if ! command -v rclone >/dev/null; then
  # The Ubuntu package is years old; take the official one.
  deb=$(mktemp --suffix=.deb)
  curl -fsSL -o "$deb" "https://downloads.rclone.org/rclone-current-linux-$(dpkg --print-architecture).deb"
  sudo dpkg -i "$deb"; rm -f "$deb"
fi
if [ ! -x "$PG_BIN/pg_dump" ] || [ ! -x "$PG_BIN/initdb" ]; then
  # Supabase runs Postgres 17; pg_dump must not be older. The server package
  # is only for the restore rehearsal: no database keeps running on the VPS.
  apt_get install -y -q postgresql-common ca-certificates
  sudo sed -i 's/^#\?create_main_cluster.*/create_main_cluster = false/' /etc/postgresql-common/createcluster.conf
  sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
  apt_get install -y -q postgresql-17
fi
echo "Xong."

echo; echo "=== 2/6. Nối database Supabase (chỉ đọc để sao chép) ==="
db_ok() { [ -f "$CFG/ket-noi" ] && [ -f "$CFG/mat-khau-db" ] && load_db && "$PG_BIN/psql" -X -Atq -c 'select 1' >/dev/null 2>&1; }
if db_ok; then echo "Đã nối từ trước."; else
  ref=$(env_value NEXT_PUBLIC_SUPABASE_URL | sed -E 's#^https?://([^.]+)\..*#\1#')
  while true; do
    read -rsp "Dán mật khẩu database Supabase rồi bấm Enter (màn hình không hiện gì là đúng): " secret; echo
    [ -n "$secret" ] || continue
    printf '%s' "$secret" > "$CFG/mat-khau-db"; unset secret
    # The IPv4 address of a project sits on one of these two machines.
    for host in ${SAO_LUU_DB_HOSTS:-aws-1-ap-southeast-1.pooler.supabase.com aws-0-ap-southeast-1.pooler.supabase.com}; do
      printf 'PGHOST=%s\nPGPORT=%s\nPGUSER=%s\nPGDATABASE=postgres\n' "$host" "${SAO_LUU_DB_PORT:-5432}" "${SAO_LUU_DB_USER:-postgres.$ref}" > "$CFG/ket-noi"
      if db_ok; then break 2; fi
    done
    echo "Chưa vào được. Kiểm tra lại mật khẩu (đổi mật khẩu xong cần đợi khoảng 1 phút)."
  done
  echo "Đã nối được database."
fi

echo; echo "=== 3/6. Đặt mật khẩu mở tệp sao lưu ==="
if [ -s "$CFG/mat-khau-tep" ]; then echo "Đã đặt từ trước."; else
  echo "Mật khẩu này mở mọi tệp sao lưu. Quên là KHÔNG ai mở được, kể cả em."
  echo "Chép ra giấy và cất nơi an toàn TRƯỚC khi gõ. Dài ít nhất 16 ký tự, không dấu tiếng Việt."
  while true; do
    read -rsp "Gõ mật khẩu: " p1; echo
    read -rsp "Gõ lại lần nữa: " p2; echo
    if [ "$p1" != "$p2" ]; then echo "Hai lần không giống nhau, gõ lại."
    elif [ "${#p1}" -lt 16 ]; then echo "Còn ngắn, cần ít nhất 16 ký tự."
    elif printf '%s' "$p1" | LC_ALL=C grep -q '[^ -~]'; then echo "Có dấu tiếng Việt hoặc ký tự lạ, chọn mật khẩu khác."
    else break; fi
  done
  printf '%s\n' "$p1" > "$CFG/mat-khau-tep"; unset p1 p2
  echo "Đã lưu."
fi

echo; echo "=== 4/6. Cho phép ghi vào Google Drive ==="
google_ok() { [ -f "$RCLONE_CONFIG" ] && rclone mkdir "$REMOTE" >/dev/null 2>&1; }
if [ "${1:-}" != "--noi-lai-google" ] && google_ok; then echo "Đã nối từ trước."; else
  read -rp "Dán Client ID (kết thúc bằng .apps.googleusercontent.com): " client_id
  read -rsp "Dán Client secret (màn hình không hiện gì là đúng): " client_secret; echo
  # drive.file: may only see and change files this tool created, nothing else
  # in the Drive.
  printf '[gdrive]\ntype = drive\nclient_id = %s\nclient_secret = %s\nscope = drive.file\n' \
    "$(tr -d '[:space:]' <<<"$client_id")" "$(tr -d '[:space:]' <<<"$client_secret")" > "$RCLONE_CONFIG"
  unset client_secret
  echo
  echo "Sắp hiện một đường dẫn bắt đầu bằng http://127.0.0.1:53682/auth"
  echo "Mở nó trên trình duyệt MÁY TÍNH của anh, chọn tài khoản Google sao lưu, bấm cho phép."
  echo "(Chỉ mở được khi đã vào VPS bằng lệnh có đoạn -L 53682:127.0.0.1:53682, xem hướng dẫn.)"
  rclone config reconnect gdrive: --auto-confirm
  google_ok || { echo "Chưa ghi được vào Google Drive. Chạy lại lệnh này."; exit 1; }
  echo "Đã nối Google Drive."
fi

echo; echo "=== 5/6. Sao lưu lần đầu (khoảng 5-15 phút vì phải chép toàn bộ ảnh) ==="
bash "$SCRIPT_DIR/sao-luu.sh"
echo; echo "--- Thử khôi phục bản vừa tạo ---"
bash "$SCRIPT_DIR/thu-khoi-phuc.sh"

echo; echo "=== 6/6. Đặt lịch 2:15 sáng mỗi ngày ==="
if ! current=$(LC_ALL=C crontab -l 2>&1); then
  # Any other error: leave the crontab alone rather than overwrite it.
  case "$current" in *"no crontab for"*) current="" ;; *) echo "$current"; exit 1 ;; esac
fi
case "$current" in
  *sao-luu/sao-luu.sh*) echo "Lịch đã có từ trước." ;;
  *) { [ -z "$current" ] || printf '%s\n' "$current"
       echo "15 2 * * * bash $HOME_DIR/current/scripts/vps/sao-luu/sao-luu.sh 2>&1 | logger -t sao-luu"
     } | crontab -
     echo "Đã đặt lịch." ;;
esac
echo; echo "HOÀN TẤT. Mật khẩu mở tệp: nhớ cất tờ giấy ở nơi an toàn, không để trên VPS hay trong Google Drive này."
