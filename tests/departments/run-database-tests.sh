#!/usr/bin/env bash
# Isolated PostgreSQL instance: never connects to production or the developer database.
set -euo pipefail
repo_dir="$(cd "$(dirname "$0")/../.." && pwd)"
pg_bin="$(pg_config --bindir)"
test_dir="$(mktemp -d)"
cleanup() { "$pg_bin/pg_ctl" -D "$test_dir/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$test_dir"; }
trap cleanup EXIT
"$pg_bin/initdb" -D "$test_dir/data" -A trust >"$test_dir/init.log"
"$pg_bin/pg_ctl" -D "$test_dir/data" -l "$test_dir/server.log" -o "-k $test_dir -p 55432 -h ''" -w start >/dev/null
export PGHOST="$test_dir" PGPORT=55432 PGDATABASE=postgres
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/tests/departments/fixture.sql" >/dev/null
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/supabase/migrations/0014_department_management.sql" >/dev/null
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/supabase/migrations/0017_department_edit_and_archive.sql" >/dev/null
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/tests/departments/workflow.sql"
psql -X -v ON_ERROR_STOP=1 -f "$repo_dir/tests/departments/edit-and-archive.sql"
python3 "$repo_dir/tests/departments/concurrency.py"
