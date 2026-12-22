#!/usr/bin/env bash
# Combo du lịch: asks the site on this VPS to read the suppliers' Google Sheets
# (seats, new dates, prices). Run by the crontab of user minhviet every 15
# minutes; deploy.sh installs that line. GitHub Actions (doc-gia-combo.yml)
# stays as a second trigger, but its schedule can be hours late.
set -euo pipefail

ENV_FILE="${ENV_FILE:-/home/minhviet/shared/.env.production.local}"
URL="${URL:-http://127.0.0.1:3000/api/cron/doc-gia-combo}"

# Read the one line needed instead of sourcing the file: other values may hold
# spaces or signs that the shell would run.
secret=$(sed -n 's/^CRON_SECRET=//p' "$ENV_FILE" | tail -n 1 | tr -d "\r\"'")
[ -n "$secret" ] || { echo "Thiếu CRON_SECRET trong $ENV_FILE"; exit 1; }

# The secret goes in through stdin, so it never shows in the process list.
printf 'header = "Authorization: Bearer %s"\n' "$secret" |
  curl -sS --fail --max-time 150 -o /dev/null -K - "$URL"
