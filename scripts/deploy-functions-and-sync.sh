#!/usr/bin/env bash
set -euo pipefail

# Deploy all functions in supabase/functions (requires supabase CLI installed and logged in)
# Usage: ./scripts/deploy-functions-and-sync.sh <project-ref>
PROJECT_REF="${1:-${SUPABASE_PROJECT_REF:-}}
"
if [ -z "$PROJECT_REF" ]; then
  echo "Usage: $0 <project-ref> or set SUPABASE_PROJECT_REF env var"
  exit 1
fi

echo "Deploying Edge Functions via supabase CLI to project: $PROJECT_REF"
for fn in rooms products room-types reservations checkin charges notify-reservation process-notifications admin-room-upsert enable-room-rls imagekit-auth imagekit-list imagekit-delete test-resend; do
  if [ -d "supabase/functions/$fn" ] || [ -f "supabase/functions/$fn/index.ts" ]; then
    echo "Deploying function: $fn"
    supabase functions deploy "$fn" --project-ref "$PROJECT_REF" || echo "Failed to deploy $fn"
  else
    echo "Function folder not found for $fn, skipping"
  fi
done

# Apply sync SQL to dedupe/sync home_room_cards with room_types
SQL_FILE="scripts/sync-cards.sql"
if [ -f "$SQL_FILE" ]; then
  echo "Applying sync SQL via supabase CLI"
  supabase db query --project-ref "$PROJECT_REF" < "$SQL_FILE"
else
  echo "Missing $SQL_FILE, skipping SQL sync"
fi

echo "Done. Check Supabase Console for function deployments and logs."
