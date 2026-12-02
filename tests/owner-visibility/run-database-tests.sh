#!/usr/bin/env bash
# Isolated local database: no production connection or existing data is used.
set -euo pipefail
repo_dir="$(cd "$(dirname "$0")/../.." && pwd)"
pg_bin="$(pg_config --bindir)"
test_dir="$(mktemp -d)"
cleanup() { "$pg_bin/pg_ctl" -D "$test_dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$test_dir"; }
trap cleanup EXIT
"$pg_bin/initdb" -D "$test_dir/data" -A trust >"$test_dir/init.log"
"$pg_bin/pg_ctl" -D "$test_dir/data" -l "$test_dir/server.log" -o "-k $test_dir -p 55433 -h ''" -w start >/dev/null
export PGHOST="$test_dir" PGPORT=55433 PGDATABASE=postgres
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/tests/owner-visibility/bootstrap.sql" >/dev/null
for migration in "$repo_dir"/supabase/migrations/*.sql; do
  if [[ "$migration" == *0018_* ]]; then psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/tests/owner-visibility/seed.sql" >/dev/null; fi
  psql -X -v ON_ERROR_STOP=1 -f "$migration" >"$test_dir/migration.log" 2>"$test_dir/migration.err" || { cat "$test_dir/migration.err"; exit 1; }
done
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/tests/owner-visibility/access.sql"
