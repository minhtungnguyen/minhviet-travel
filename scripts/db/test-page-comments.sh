#!/usr/bin/env bash
# Builds a throw-away local Postgres (apply-order.txt, then every later
# migration and policy, then the RBAC seeds + seeds/0029_page_comments.sql)
# and runs database/tests/page_comments.test.sql. Never touches a real
# database. Needs Postgres 15+ server binaries.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="$ROOT/database"
PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
PORT="${PGTEST_PORT:-54332}"
WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown -R postgres "$WORK"; RUN_AS=(sudo -u postgres); fi
cleanup() { "${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d postgres)
apply() { "${PSQL[@]}" -f "$1" >/dev/null; }
"${PSQL[@]}" -c "create schema if not exists extensions; alter database postgres set search_path = \"\$user\", public, extensions;" >/dev/null
apply "$DB/tests/supabase_shim.sql"
applied="$(grep -E '^database/(migrations|policies)/' "$DB/apply-order.txt")"
while read -r f; do apply "$ROOT/$f"; done <<<"$applied"
for f in "$DB"/migrations/*.sql "$DB"/policies/*.sql; do
  rel="${f#$ROOT/}"
  grep -qxF "$rel" <<<"$applied" && continue
  apply "$f"
done
for s in 0001_core_master_data 0002_organization 0003_rbac 0029_page_comments; do apply "$DB/seeds/$s.sql"; done
"${PSQL[@]}" -f "$DB/tests/page_comments.test.sql"
