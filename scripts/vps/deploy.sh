#!/usr/bin/env bash
# Deploy the checked-out main branch to the BKNS VPS without taking the site
# down while it builds (chosen by the owner 09/12/2026, replaces Vercel).
#
# Layout on the VPS (user minhviet):
#   ~/app                         git checkout of main (source only)
#   ~/shared/.env.production.local  secrets, created by the owner, chmod 600
#   ~/releases/<time>-<sha>/      one built copy per deploy
#   ~/current -> ~/releases/...   what systemd (minhviet-web) serves
#
# Steps: copy source to a new release folder, install + build there (the
# running site is untouched), switch ~/current, restart, check the home page
# answers 200; if not, switch back to the previous release and fail.
# Keeps the 3 newest releases.
set -euo pipefail

HOME_DIR="${HOME_DIR:-/home/minhviet}"
SRC="$HOME_DIR/app"
ENV_FILE="$HOME_DIR/shared/.env.production.local"
RELEASES="$HOME_DIR/releases"
CURRENT="$HOME_DIR/current"
SERVICE="minhviet-web"
KEEP=3

[ -f "$ENV_FILE" ] || { echo "Thiếu $ENV_FILE"; exit 1; }

sha=$(git -C "$SRC" rev-parse --short HEAD)
release="$RELEASES/$(date +%Y%m%d-%H%M%S)-$sha"
mkdir -p "$RELEASES"
echo "==> Bản mới: $sha -> $release"

rsync -a --delete --exclude .git --exclude node_modules --exclude .next \
  --exclude '.env*.local' "$SRC/" "$release/"
ln -sfn "$ENV_FILE" "$release/.env.production.local"

cd "$release"
pnpm install --frozen-lockfile --prefer-offline
NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=2048}" pnpm build

# Keep resized images (next/image cache) across releases, so each deploy does
# not make the VPS re-convert every photo on the next visits.
mkdir -p "$HOME_DIR/shared/image-cache" "$release/.next/cache"
rm -rf "$release/.next/cache/images"
ln -sfn "$HOME_DIR/shared/image-cache" "$release/.next/cache/images"

previous=$(readlink -f "$CURRENT" 2>/dev/null || true)
ln -sfn "$release" "$CURRENT"
sudo systemctl restart "$SERVICE"

ok=""
for _ in $(seq 1 30); do
  sleep 2
  code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3000/ || true)
  if [ "$code" = "200" ]; then ok=1; break; fi
done

if [ -z "$ok" ]; then
  echo "!! Trang chủ không trả 200 (mã: ${code:-none}). Quay lại bản trước."
  if [ -n "$previous" ] && [ -d "$previous" ]; then
    ln -sfn "$previous" "$CURRENT"
    sudo systemctl restart "$SERVICE"
  fi
  exit 1
fi

echo "==> Đã lên web: $sha"

# Scheduled jobs run from this machine's crontab, on time (GitHub's schedules
# run hours late). The list is lib/ai-hub/schedules.json; cai-lich.mjs keeps
# every line it does not own. Never fails the deploy.
install_schedules() {
  local old new
  if ! old=$(LC_ALL=C crontab -l 2>&1); then
    # Any other error: leave the crontab alone rather than overwrite it.
    case "$old" in *"no crontab for"*) old="" ;; *) return 1 ;; esac
  fi
  new=$(printf '%s\n' "$old" | node "$release/scripts/vps/cai-lich.mjs" "$release/lib/ai-hub/schedules.json" "$CURRENT") || return 1
  [ -n "$new" ] || return 1
  [ "$new" = "$old" ] || printf '%s\n' "$new" | crontab -
}
install_schedules && echo "==> Đã đặt các lịch chạy tự động" || echo "!! Chưa đặt được các lịch chạy tự động"

# Nginx settings the site needs (why: see the file itself). Put back as it was
# when `nginx -t` refuses the result. Never fails the deploy.
install_nginx_conf() {
  local src="$release/scripts/vps/nginx/minhviet-proxy-buffers.conf"
  local dest="${NGINX_CONF_DIR:-/etc/nginx/conf.d}/minhviet-proxy-buffers.conf"
  local backup=""
  cmp -s "$src" "$dest" && return 0
  if [ -f "$dest" ]; then
    backup=$(mktemp) || return 1
    cat "$dest" > "$backup" || return 1
  fi
  if sudo install -m 644 "$src" "$dest" && sudo nginx -t && sudo systemctl reload nginx; then
    return 0
  fi
  if [ -n "$backup" ]; then sudo install -m 644 "$backup" "$dest"; else sudo rm -f "$dest"; fi
  return 1
}
install_nginx_conf && echo "==> Nginx: đã đủ chỗ cho cookie đăng nhập" || echo "::warning::Chưa đặt được cấu hình Nginx, đăng nhập Admin có thể lỗi 502"

# Remove old releases, never the one being served.
ls -1dt "$RELEASES"/*/ | tail -n +$((KEEP + 1)) | while read -r old; do
  [ "$(readlink -f "$old")" = "$(readlink -f "$CURRENT")" ] || rm -rf "$old"
done
