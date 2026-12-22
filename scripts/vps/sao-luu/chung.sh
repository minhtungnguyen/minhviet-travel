# shellcheck shell=bash disable=SC2034
# Shared by the nightly backup scripts (sao-luu.sh, thu-khoi-phuc.sh,
# cai-dat.sh). Sourced, never run on its own. No secret is written here: every
# one lives in a file on the VPS that only user minhviet can read.
#
#   ~/shared/.env.production.local   the site's own keys (already there)
#   ~/shared/sao-luu/ket-noi         database host/user (cai-dat.sh writes it)
#   ~/shared/sao-luu/mat-khau-db     Supabase database password
#   ~/shared/sao-luu/mat-khau-tep    password that opens the .7z backup files
#   ~/shared/sao-luu/rclone.conf     permission to write to Google Drive
#   ~/shared/sao-luu/kho-tep/        local copy of the uploaded images/files

HOME_DIR="${HOME_DIR:-/home/minhviet}"
ENV_FILE="${ENV_FILE:-$HOME_DIR/shared/.env.production.local}"
CFG="${SAO_LUU_CFG:-$HOME_DIR/shared/sao-luu}"
MIRROR="$CFG/kho-tep"
REMOTE="${SAO_LUU_REMOTE:-gdrive:SAO-LUU-WEB-MINH-VIET}"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/17/bin}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

export RCLONE_CONFIG="$CFG/rclone.conf"
# Deleted old backups would otherwise sit in the Drive bin and use the quota.
export RCLONE_DRIVE_USE_TRASH=false
export RCLONE_RETRIES=5
export PGSSLMODE="${PGSSLMODE:-require}"
export PGCONNECT_TIMEOUT=20

umask 077

# One value of the site's env file. Read, not sourced: values may hold signs
# that the shell would run.
env_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1 | tr -d "\r\"'"; }

load_db() {
  local key value
  while IFS='=' read -r key value; do
    case "$key" in PGHOST|PGPORT|PGUSER|PGDATABASE) export "$key=$value" ;; esac
  done < "$CFG/ket-noi"
  PGPASSWORD=$(cat "$CFG/mat-khau-db")
  export PGPASSWORD
}

# Goes to "Nhóm Vận hành" when it exists, else "Nhóm Lead". The token goes in
# through stdin so it never shows in the process list.
telegram() {
  local token chat
  token=$(env_value TELEGRAM_BOT_TOKEN)
  chat=$(env_value TELEGRAM_OPS_CHAT_ID)
  [ -n "$chat" ] || chat=$(env_value TELEGRAM_CHAT_ID)
  [ -n "$token" ] && [ -n "$chat" ] || { echo "Chưa có Telegram, không gửi được tin."; return 1; }
  printf 'url = "%s/bot%s/sendMessage"\n' "${TELEGRAM_API:-https://api.telegram.org}" "$token" |
    curl -sS --fail --retry 3 --max-time 30 -o /dev/null -K - \
      --data-urlencode "chat_id=$chat" --data-urlencode "text=$1"
}

# 7-Zip reads the password from stdin, so it never shows in the process list.
zip_encrypted() { # <archive> <folder whose content goes in>
  local pass; pass=$(cat "$CFG/mat-khau-tep")
  (cd "$2" && printf '%s\n%s\n' "$pass" "$pass" | 7z a -t7z -mhe=on -mx=5 -bso0 -bsp0 -p "$1" . >/dev/null)
}
unzip_encrypted() { # <archive> <destination folder>
  7z x -bso0 -bsp0 -o"$2" "$1" < "$CFG/mat-khau-tep" >/dev/null
}

human() { numfmt --to=iec --suffix=B "$1"; }
