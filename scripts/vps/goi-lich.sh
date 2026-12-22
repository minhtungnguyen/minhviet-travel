#!/usr/bin/env bash
# Calls one scheduled job of the site on this VPS, e.g.
#   goi-lich.sh /api/cron/tro-ly-truyen-thong
# Run by the crontab of user minhviet; deploy.sh installs the lines
# from lib/ai-hub/schedules.json. GitHub Actions keeps a later second trigger for each
# job, because its schedules run hours late on this repository.
set -euo pipefail

ENV_FILE="${ENV_FILE:-/home/minhviet/shared/.env.production.local}"
BASE_URL="${BASE_URL:-http://127.0.0.1:3000}"

path="${1:-}"
case "$path" in /api/cron/*) ;; *) echo "Cách dùng: goi-lich.sh /api/cron/<tên lịch>"; exit 2 ;; esac

# Read the one line needed instead of sourcing the file: other values may hold
# spaces or signs that the shell would run.
secret=$(sed -n 's/^CRON_SECRET=//p' "$ENV_FILE" | tail -n 1 | tr -d "\r\"'")
[ -n "$secret" ] || { echo "Thiếu CRON_SECRET trong $ENV_FILE"; exit 1; }

# The secret goes in through stdin, so it never shows in the process list.
printf 'header = "Authorization: Bearer %s"\n' "$secret" |
  curl -sS --fail --max-time 150 -o /dev/null -K - "$BASE_URL$path"
