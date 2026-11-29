#!/usr/bin/env bash
# Builds a throw-away local Postgres with every migration, policy and
# non-demo seed in the repo, then runs database/tests/visa_catalog.test.sql.
# Never touches a real database. Needs Postgres 15+ server binaries.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
DB="$ROOT/database"
PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
PORT="${PGTEST_PORT:-54331}"
WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then chown -R postgres "$WORK"; RUN_AS=(sudo -u postgres); fi
cleanup() { "${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
"${RUN_AS[@]}" "$PG_BIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"${RUN_AS[@]}" "$PG_BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d postgres)
apply() { echo "  apply ${1#$ROOT/}"; "${PSQL[@]}" -f "$1" >/dev/null; }
apply "${SHIM:-$DB/tests/supabase_shim.sql}"
for f in "$DB"/migrations/*.sql; do apply "$f"; done
for f in "$DB"/policies/*.sql; do apply "$f"; done
for f in "$DB"/seeds/*.sql; do case "$f" in *_demo*) continue;; esac; apply "$f"; done
"${PSQL[@]}" -f "$DB/tests/visa_catalog.test.sql"
