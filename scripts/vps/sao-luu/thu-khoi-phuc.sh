#!/usr/bin/env bash
# Rehearses a restore: takes the newest backup from Google Drive, unlocks it,
# loads it into a throw-away database on this VPS and compares every table
# with the counts written down when the backup was made. The live site and the
# Supabase database are never touched; everything made here is deleted at the
# end.
#
#   bash thu-khoi-phuc.sh                               newest daily backup
#   bash thu-khoi-phuc.sh hang-tuan/minhviet-....7z     that one
set -euo pipefail
. "$(dirname "$(readlink -f "$0")")/chung.sh"

step="tải bản sao lưu từ Google Drive"
work=$(mktemp -d "$CFG/thu.XXXXXX")
finish() {
  local code=$?
  trap - EXIT
  "$PG_BIN/pg_ctl" -D "$work/pg" -m immediate stop >/dev/null 2>&1 || true
  if [ "$code" -ne 0 ]; then
    tail -n 5 "$work/pg.log" "$work/khoi-phuc.log" 2>/dev/null || true
    echo "!! Thử khôi phục KHÔNG đạt ở bước: $step"
    telegram "🔴 Thử khôi phục bản sao lưu KHÔNG đạt ở bước: $step. Web không bị ảnh hưởng." || true
  fi
  rm -rf "$work"
  exit "$code"
}
trap finish EXIT

file="${1:-}"
if [ -z "$file" ]; then
  newest=$(rclone lsf --files-only "$REMOTE/hang-ngay" | grep -E '^minhviet-[0-9-]+\.7z$' | sort | tail -1)
  [ -n "$newest" ] || { echo "Chưa có bản sao lưu nào."; exit 1; }
  file="hang-ngay/$newest"
fi
echo "==> Bản dùng để thử: $file"
rclone copyto "$REMOTE/$file" "$work/ban-sao.7z"

step="mở khóa bằng mật khẩu"
echo "==> $step"
mkdir "$work/goi"
unzip_encrypted "$work/ban-sao.7z" "$work/goi"

step="dựng database tạm"
echo "==> $step"
# cai-dat.sh may have exported the Supabase address: forget it from here on.
unset PGPASSWORD PGHOST PGPORT PGUSER PGDATABASE
"$PG_BIN/initdb" -D "$work/pg" -U postgres -A trust -E UTF8 --locale=C.UTF-8 >/dev/null
# Only a socket inside this private folder, no network port.
"$PG_BIN/pg_ctl" -D "$work/pg" -o "-k '$work' -c listen_addresses='' -c fsync=off" -l "$work/pg.log" -w start >/dev/null
DB=(-h "$work" -U postgres -d postgres)
psql_tmp() { PGSSLMODE=disable "$PG_BIN/psql" -X -q -At -v ON_ERROR_STOP=1 "${DB[@]}" "$@"; }

# What every Supabase project already has and a bare Postgres does not.
while read -r role; do
  [ "$role" = postgres ] || printf 'create role "%s" nologin;\n' "$role"
done < "$work/goi/vai-tro.txt" | psql_tmp
{
  echo 'drop schema public;'
  while IFS=$'\t' read -r ext schema; do
    case "$ext" in uuid-ossp|pgcrypto|citext|pg_trgm|unaccent)
      printf 'create schema if not exists "%s"; create extension "%s" schema "%s";\n' "$schema" "$ext" "$schema" ;;
    esac
  done < "$work/goi/tien-ich.txt"
} | PGOPTIONS='-c client_min_messages=warning' psql_tmp

step="nạp dữ liệu vào database tạm"
echo "==> $step"
PGSSLMODE=disable "$PG_BIN/pg_restore" "${DB[@]}" --no-owner --exit-on-error "$work/goi/database.dump" 2> "$work/khoi-phuc.log"

step="đối chiếu số dòng từng bảng"
echo "==> $step"
tables=0; rows=0; wrong=0
while IFS=$'\t' read -r table expected; do
  got=$(psql_tmp -c "select count(*) from \"${table%%.*}\".\"${table#*.}\"" < /dev/null)
  tables=$((tables + 1)); rows=$((rows + got))
  [ "$got" = "$expected" ] || { echo "   Lệch: $table có $got, đúng ra $expected"; wrong=$((wrong + 1)); }
done < "$work/goi/so-dong.tsv"
[ "$tables" -gt 0 ] && [ "$wrong" -eq 0 ] || exit 1
leads=$(psql_tmp -c 'select count(*) from public.form_submissions')
articles=$(psql_tmp -c 'select count(*) from public.content_articles')

step="đối chiếu ảnh trên Google Drive"
echo "==> $step"
rclone check "$MIRROR/media-public" "$REMOTE/anh-web" --one-way -q
images=$(rclone lsf -R --files-only "$REMOTE/anh-web" | wc -l)
private=$(find "$work/goi/tep-rieng" -type f 2>/dev/null | wc -l)

message="🟢 Thử khôi phục ĐẠT ($file)
$tables bảng, $rows dòng, khớp từng bảng với lúc sao lưu
Khách để lại thông tin: $leads, bài viết: $articles
Ảnh trên Google Drive: $images, tệp riêng trong bản khóa: $private"
echo "$message"
telegram "$message" || true
