#!/usr/bin/env bash
# Replay a failed outbound integration sync (e.g. Square) for one order.
#
#   REP_EMAIL=you@zorgo.com REP_PASSWORD=... ./scripts/retry-sync.sh 8162
#
# Hits prod by default. Same three-leg auth as access-matrix.sh: password
# login for a Supabase token, exchange that for a dashboard token, then call
# the retry route through the gateway. Safe to re-run — mirror() no-ops if
# the order already synced.
set -euo pipefail

ORDER_ID="${1:?usage: retry-sync.sh <orderId>}"

: "${SUPABASE_URL:=https://dhnpoxorllfdobwftkyb.supabase.co}"
: "${SUPABASE_ANON_KEY:=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRobnBveG9ybGxmZG9id2Z0a3liIiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzkwNTQxMDgsImV4cCI6MjA1NDYzMDEwOH0.zI8PwbgKwijHZ1QmxJqmaPrFvg02w1vOY2Qcs7SddzI}"
: "${GATEWAY_URL:=https://api.zorgotech.com}"
: "${REP_EMAIL:?set REP_EMAIL to your portal rep login}"
: "${REP_PASSWORD:?set REP_PASSWORD to your portal rep password}"

supabase_token=$(
	curl -fsS -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
		-H "apikey: $SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
		-d "{\"email\":\"$REP_EMAIL\",\"password\":\"$REP_PASSWORD\"}" |
		jq -re .access_token
) || { echo "login failed for $REP_EMAIL" >&2; exit 1; }

dashboard_token=$(
	curl -fsS -X POST "$GATEWAY_URL/auth/dashboard-token" \
		-H "Authorization: Bearer $supabase_token" | jq -re .token
) || { echo "dashboard-token exchange failed" >&2; exit 1; }

curl -fsS -X POST "$GATEWAY_URL/integrations/retry" \
	-H "Authorization: Bearer $dashboard_token" -H "Content-Type: application/json" \
	-d "{\"orderId\": $ORDER_ID}" | jq .
