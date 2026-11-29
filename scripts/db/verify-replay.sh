#!/usr/bin/env bash
# Replays database/apply-order.txt (and optionally the production seed set)
# into a throwaway local Postgres database, with a minimal stand-in for the
# Supabase-provided roles/schemas, then prints object counts to compare with
# a live project. Never connects to a remote database.
#
# Usage: PGHOST=... PGPORT=... PGUSER=postgres scripts/db/verify-replay.sh [--with-prod-seeds]
set -euo pipefail
cd "$(dirname "$0")/../.."

DB="mv_replay_$$"
PSQL=(psql -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" -d postgres -c "create database $DB"
trap '"${PSQL[@]}" -d postgres -c "drop database if exists $DB" >/dev/null' EXIT

"${PSQL[@]}" -d "$DB" <<SQL
do \$\$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end \$\$;
create schema auth;
create schema extensions;
create table auth.users (id uuid primary key, email text);
create function auth.uid() returns uuid language sql stable
  as \$f\$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid \$f\$;
alter database $DB set search_path = "\$user", public, extensions;
SQL

apply_list() {
  grep -vE '^\s*(#|$)' "$1" | while read -r f; do
    "${PSQL[@]}" -d "$DB" -f "$f" >/dev/null
    echo "applied $f"
  done
}

apply_list database/apply-order.txt
if [[ "${1:-}" == "--with-prod-seeds" ]]; then
  apply_list database/seeds/production-seed-order.txt
fi

"${PSQL[@]}" -d "$DB" -tA -F ' | ' <<'SQL'
select 'public tables', count(*) from information_schema.tables where table_schema = 'public';
select 'rls enabled', count(*) from pg_tables where schemaname = 'public' and rowsecurity;
select 'policies', count(*) from pg_policies where schemaname = 'public';
select 'policies with bare auth.uid()', count(*) from pg_policies
  where schemaname = 'public' and (coalesce(qual, '') || coalesce(with_check, '')) ~ 'auth\.uid\(\)'
    and (coalesce(qual, '') || coalesce(with_check, '')) !~ 'SELECT auth\.uid\(\) AS';
select 'citext schema', extnamespace::regnamespace::text from pg_extension where extname = 'citext';
select 'fn ' || proname, coalesce(array_to_string(proconfig, ','), '(none)') from pg_proc
  where proname in ('set_updated_at', 'forbid_mutation') order by proname;
select 'roles/permissions/role_permissions',
  (select count(*) from roles) || '/' || (select count(*) from permissions) || '/' || (select count(*) from role_permissions);
SQL
