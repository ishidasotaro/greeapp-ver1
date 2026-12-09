#!/usr/bin/env bash
# 使い方: PGHOST=... PGPORT=... PGUSER=postgres ./supabase/tests/run.sh
# 一時データベース greeapp_test を作り直して、スタブ → マイグレーション → シード → テストの順に実行する。
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=greeapp_test
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
for f in supabase/tests/00_supabase_stub.sql supabase/migrations/*.sql supabase/seed.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
psql -d "$DB" -f supabase/tests/10_rls_test.sql
