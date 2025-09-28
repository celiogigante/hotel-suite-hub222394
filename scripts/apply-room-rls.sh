#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SQL_FILE="$SCRIPT_DIR/enable-room-rls.sql"

if [ ! -f "$SQL_FILE" ]; then
  echo "Missing $SQL_FILE" >&2
  exit 1
fi

# If supabase CLI is available, try using it first
if command -v supabase >/dev/null 2>&1; then
  PROJECT_REF="${1:-${SUPABASE_PROJECT_REF:-}}"
  if [ -z "$PROJECT_REF" ]; then
    echo "Usage: $0 <project-ref>" >&2
    echo "Or set SUPABASE_PROJECT_REF env var." >&2
    exit 1
  fi
  echo "Applying SQL via supabase CLI to project: $PROJECT_REF"
  supabase db query --project-ref "$PROJECT_REF" < "$SQL_FILE"
  exit $?
fi

# Fallback to using psql if PGCONN env var is provided
if command -v psql >/dev/null 2>&1; then
  if [ -z "${PGCONN:-}" ]; then
    echo "psql found but PGCONN env var is not set. Export PGCONN='postgresql://user:pass@host:port/db' and rerun." >&2
    exit 1
  fi
  echo "Applying SQL via psql using PGCONN"
  PGPASSWORD="${PGPASSWORD:-}" psql "$PGCONN" -f "$SQL_FILE"
  exit $?
fi

echo "No supported CLI found. Install supabase CLI (https://supabase.com/docs/guides/cli) or psql client." >&2
exit 2
