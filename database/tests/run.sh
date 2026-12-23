#!/usr/bin/env bash
# Runs the database RLS/RBAC tests against a throw-away local Postgres.
#
#   database/tests/run.sh             # full schema + policies + seeds, then tests
#   SKIP_FIX=1 database/tests/run.sh  # same but WITHOUT policies/0007, to show
#                                     # the tests catch the original holes
#   FRESH_ONLY=1 database/tests/run.sh # do not re-apply 0007 after the seeds
#                                     # (checks the fresh-environment order)
#
# Needs Postgres 15+ server binaries (initdb/pg_ctl) on PATH or in PG_BIN.
# Never point this at a real database: it creates its own cluster in a
# temp directory and deletes it afterwards.
set -euo pipefail

DB_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb 2>/dev/null || ls -d /usr/lib/postgresql/*/bin/initdb | tail -1)")}"
PORT="${PGTEST_PORT:-54329}"
WORK="$(mktemp -d)"
RUN_AS=()
if [ "$(id -u)" = "0" ]; then
  chown -R postgres "$WORK"
  RUN_AS=(sudo -u postgres)
  command -v sudo >/dev/null || RUN_AS=(su postgres -s /bin/bash -c)
fi

pg() { if [ "${RUN_AS[0]:-}" = "su" ]; then "${RUN_AS[@]}" "$(printf '%q ' "$@")"; else "${RUN_AS[@]}" "$@"; fi; }

cleanup() { pg "$PG_BIN/pg_ctl" -D "$WORK/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

pg "$PG_BIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
pg "$PG_BIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null

export PGOPTIONS="-c client_min_messages=warning"
PSQL=(psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d postgres)

apply() { echo "  apply ${1#$DB_DIR/}"; "${PSQL[@]}" -f "$1" >/dev/null; }

echo "Building schema"
apply "$DB_DIR/tests/supabase_shim.sql"
# Policies 0001-0003 (helper functions + base RLS) must exist before
# migration 0014 (database/apply-order.txt): 0014/0015 alter them and later
# migrations (e.g. 0027) call auth_has_permission(). Every other policy file
# runs after all migrations.
for f in "$DB_DIR"/migrations/*.sql; do
  case "$f" in *0014_*) for p in "$DB_DIR"/policies/000[123]_*.sql; do apply "$p"; done;; esac
  apply "$f"
done
for f in "$DB_DIR"/policies/*.sql; do
  case "$f" in */000[123]_*) continue;; esac
  if [ -n "${SKIP_FIX:-}" ] && [[ "$f" == *0007_rbac_privilege_escalation_hardening.sql ]]; then
    echo "  SKIP ${f#$DB_DIR/}"; continue
  fi
  apply "$f"
done
# Demo-content seeds are skipped: they are not needed for RBAC and
# seeds/0007_attraction_ticket_demo.sql currently fails on a clean DB
# (destination FK), which is a separate issue.
for f in "$DB_DIR"/seeds/*.sql; do
  case "$f" in *_demo*) echo "  skip ${f#$DB_DIR/} (demo content)"; continue;; esac
  apply "$f"
done
# The 0007 ADMIN clean-up must also hold on a DB seeded with the OLD seed.
if [ -z "${SKIP_FIX:-}" ] && [ -z "${FRESH_ONLY:-}" ]; then apply "$DB_DIR/policies/0007_rbac_privilege_escalation_hardening.sql"; fi
# 0007 restores its own function bodies, so the two-factor check goes on again.
apply "$DB_DIR/policies/0041_mfa_aal2_enforcement.sql"

echo "Running tests"
status=0
# Each test file gets its own copy of the built database, so test fixtures
# (several files reuse the same user ids) cannot collide.
i=0
for t in "$DB_DIR"/tests/*.test.sql; do
  echo "== ${t#$DB_DIR/}"
  i=$((i + 1))
  "${PSQL[@]}" -c "create database t_$i template postgres" >/dev/null
  psql -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U postgres -d "t_$i" -f "$t" || status=1
done
exit $status
