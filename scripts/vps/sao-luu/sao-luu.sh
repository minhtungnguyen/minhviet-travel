#!/usr/bin/env bash
# Nightly backup of the site to Google Drive (owner's choice 22/12/2026).
# Run by the crontab of user minhviet at 2:15; cai-dat.sh installs that line.
# Only reads the database and the site's files, never writes to them.
#
# On Google Drive, inside SAO-LUU-WEB-MINH-VIET:
#   hang-ngay/minhviet-YYYY-MM-DD.7z  locked with a password; newest 7 kept
#   hang-tuan/minhviet-YYYY-MM-DD.7z  the Sunday copy; newest 4 kept
#   anh-web/                          images already public on the site
#   anh-da-xoa/YYYY-MM-DD/            images removed/replaced that day, 35 days
#   ma-nguon/                         source code with history, newest 2 kept
#
# Telegram: every failure, plus one success message a week. No weekly message
# = the VPS or its crontab is not running, go and look.
set -euo pipefail
. "$(dirname "$(readlink -f "$0")")/chung.sh"

today=$(date +%F)
step="chuẩn bị"
work=""
snapshot_pid=""

finish() {
  local code=$?
  trap - EXIT
  [ -z "$snapshot_pid" ] || kill "$snapshot_pid" 2>/dev/null || true
  [ -z "$work" ] || rm -rf "$work"
  if [ "$code" -ne 0 ]; then
    echo "!! Sao lưu LỖI ở bước: $step"
    telegram "🔴 SAO LƯU LỖI ngày $(date +%d/%m/%Y)
Bước bị lỗi: $step
Web vẫn chạy bình thường, các bản sao lưu cũ trên Google Drive vẫn còn.
Xem chi tiết trên VPS: journalctl -t sao-luu -n 40" || true
  fi
  exit "$code"
}
trap finish EXIT

exec 9>"$CFG/khoa"
flock -n 9 || { step="bản sao lưu trước còn đang chạy"; exit 1; }

free_kb=$(df --output=avail "$CFG" | tail -1)
[ "$free_kb" -gt $((3 * 1024 * 1024)) ] || { step="ổ đĩa VPS còn dưới 3 GB"; exit 1; }

work=$(mktemp -d "$CFG/tam.XXXXXX")
pack="$work/goi"
mkdir -p "$pack/cau-hinh-may-chu" "$pack/tep-rieng" "$work/len" "$MIRROR"
load_db
PSQL=("$PG_BIN/psql" -X -q -At -v ON_ERROR_STOP=1)

# --- 1. Database -----------------------------------------------------------
step="đọc database"
echo "==> $step"
# Live login sessions and one-time codes: useless after a restore, and risky
# to keep. Table structure is still saved.
skip_data=(sessions refresh_tokens flow_state one_time_tokens mfa_challenges mfa_amr_claims
  webauthn_challenges oauth_authorizations oauth_client_states saml_relay_states)
skip_args=(); skip_sql="''"
for t in "${skip_data[@]}"; do skip_args+=("--exclude-table-data=auth.$t"); skip_sql+=",'auth.$t'"; done

# Hold one snapshot so the row counts match the dump exactly, even if a
# customer sends a form in the middle of the night.
coproc SNAP { "${PSQL[@]}" 2>&1; }
snapshot_pid=$SNAP_PID
echo "begin isolation level repeatable read read only; select pg_export_snapshot();" >&"${SNAP[1]}"
read -r -t 60 snapshot <&"${SNAP[0]}"
[[ "$snapshot" =~ ^[0-9A-F]+-[0-9A-F]+-[0-9]+$ ]] || { echo "$snapshot"; exit 1; }

cat >&"${SNAP[1]}" <<SQL
\\o $pack/so-dong.tsv
select n.nspname || '.' || c.relname || E'\\t' ||
  (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I.%I', n.nspname, c.relname), false, true, '')))[1]
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r' and n.nspname in ('public','auth','storage','supabase_migrations')
  and n.nspname || '.' || c.relname not in ($skip_sql)
order by 1;
\\o $pack/vai-tro.txt
select rolname from pg_roles where rolname !~ '^pg_' order by 1;
\\o $pack/tien-ich.txt
select extname || E'\\t' || nspname from pg_extension e join pg_namespace n on n.oid = extnamespace order by 1;
\\o $work/tep.jsonl
select json_build_object('b', bucket_id, 'n', name, 's', (metadata->>'size')::bigint,
  't', floor(extract(epoch from updated_at) * 1000)) from storage.objects order by bucket_id, name;
\\o $work/kho-rieng.txt
select id from storage.buckets where not public;
\\o
select 'xong';
SQL
read -r -t 300 answer <&"${SNAP[0]}"
[ "$answer" = "xong" ] || { echo "$answer"; exit 1; }

"$PG_BIN/pg_dump" --format=custom --snapshot="$snapshot" \
  -n public -n auth -n storage -n supabase_migrations "${skip_args[@]}" -f "$pack/database.dump"
kill "$snapshot_pid" 2>/dev/null || true
snapshot_pid=""
"$PG_BIN/pg_restore" --list "$pack/database.dump" >/dev/null
tables=$(wc -l < "$pack/so-dong.tsv")
[ "$tables" -gt 0 ] || exit 1

# --- 2. Files uploaded in Admin --------------------------------------------
# A failed image must not stop tonight's database copy: note it, go on, and
# report the failure at the end.
step="tải ảnh từ Supabase"
echo "==> $step"
images_ok=1
SUPABASE_URL=$(env_value NEXT_PUBLIC_SUPABASE_URL) SUPABASE_KEY=$(env_value SUPABASE_SERVICE_ROLE_KEY) \
  node "$SCRIPT_DIR/tai-anh.mjs" "$work/tep.jsonl" "$MIRROR" || images_ok=""
# Private buckets (supplier files) go inside the locked archive.
while read -r bucket; do
  [ ! -d "$MIRROR/$bucket" ] || cp -al "$MIRROR/$bucket" "$pack/tep-rieng/"
done < "$work/kho-rieng.txt"

# --- 3. Server settings: names only for the env file, never values ---------
sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)=.*/\1/p' "$ENV_FILE" > "$pack/cau-hinh-may-chu/ten-bien-moi-truong.txt"
crontab -l > "$pack/cau-hinh-may-chu/crontab.txt" 2>/dev/null || true
for f in /etc/nginx/sites-available/minhviet /etc/systemd/system/minhviet-web.service; do
  [ ! -r "$f" ] || cp "$f" "$pack/cau-hinh-may-chu/"
done

# --- 4. Lock and upload ----------------------------------------------------
step="nén và khóa tệp bằng mật khẩu"
echo "==> $step"
name="minhviet-$today.7z"
zip_encrypted "$work/len/$name" "$pack"
7z t -bso0 -bsp0 "$work/len/$name" < "$CFG/mat-khau-tep" >/dev/null
size=$(stat -c %s "$work/len/$name")

upload() { rclone copy "$1" "$REMOTE/$2" && rclone check "$1" "$REMOTE/$2" --one-way -q; }
# Newest <keep> files of a folder stay. Counts files, not days: if backups
# stop for a month, the last good ones are still there.
prune() { # <folder> <keep> <extension>
  rclone lsf --files-only "$REMOTE/$1" | grep -E "^[a-z-]+-[0-9]{4}-[0-9]{2}-[0-9]{2}\.$3\$" | sort -r | tail -n +$(($2 + 1)) |
    while read -r old; do rclone deletefile "$REMOTE/$1/$old"; done
}

step="tải lên Google Drive (nếu lặp lại: có thể Google hết hạn quyền, chạy lại cai-dat.sh)"
echo "==> $step"
upload "$work/len" hang-ngay
prune hang-ngay 7 7z || true

newest_week=$(rclone lsf --files-only "$REMOTE/hang-tuan" 2>/dev/null | sort | tail -1 | grep -oE '[0-9]{4}-[0-9]{2}-[0-9]{2}' || true)
weekly=""
if [ "$(date +%u)" = 7 ] || [ -z "$newest_week" ] || [ "$newest_week" \< "$(date -d '6 days ago' +%F)" ]; then
  weekly=1
  upload "$work/len" hang-tuan
  prune hang-tuan 4 7z || true
fi

step="tải ảnh lên Google Drive"
echo "==> $step"
if [ -n "$images_ok" ] && [ -d "$MIRROR/media-public" ]; then
  rclone sync "$MIRROR/media-public" "$REMOTE/anh-web" --backup-dir "$REMOTE/anh-da-xoa/$today"
  cutoff=$(date -d '35 days ago' +%F)
  rclone lsf --dirs-only "$REMOTE/anh-da-xoa" 2>/dev/null | tr -d / | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' |
    while read -r day; do [ "$day" \> "$cutoff" ] || rclone purge "$REMOTE/anh-da-xoa/$day"; done || true
fi

if [ -n "$weekly" ] && [ -d "$HOME_DIR/app/.git" ]; then
  step="sao lưu mã nguồn"
  echo "==> $step"
  mkdir -p "$work/ma"
  git -C "$HOME_DIR/app" bundle create -q "$work/ma/ma-nguon-$today.bundle" HEAD --branches
  upload "$work/ma" ma-nguon
  prune ma-nguon 2 bundle || true
fi

[ -n "$images_ok" ] || { step="tải ảnh từ Supabase (database hôm nay đã sao lưu xong, chỉ thiếu một số ảnh)"; exit 1; }

echo "==> Xong: $name ($(human "$size")), $tables bảng"
if [ -n "$weekly" ]; then
  rows() { awk -F'\t' -v t="$1" '$1==t{print $2}' "$pack/so-dong.tsv"; }
  used=$(rclone size --json "$REMOTE" 2>/dev/null | sed -n 's/.*"bytes":\([0-9]*\).*/\1/p' || true)
  telegram "🟢 Sao lưu tuần này ổn, ngày $(date +%d/%m/%Y)
Bản mới nhất: $name ($(human "$size"))
Khách để lại thông tin: $(rows public.form_submissions), bài viết: $(rows public.content_articles)
Ảnh và tệp: $(wc -l < "$work/tep.jsonl")
Đang dùng trên Google Drive: $([ -n "$used" ] && human "$used" || echo "chưa đọc được") (Google cho miễn phí 15 GB)
Tuần nào không thấy tin này là sao lưu đã dừng, cần kiểm tra." || echo "!! Không gửi được tin Telegram"
fi
