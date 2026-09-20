#!/usr/bin/env bash
# Replay a failed outbound integration sync (e.g. Square) for one order by
# SSHing into Main Service and running its bundled retry:sync script
# (apps/zorgo_backend/services/main_service/scripts/retry-sync.mjs) —
# no rep login, no HTTP round trip.
#
#   ./scripts/retry-sync-ssh.sh 8162
set -euo pipefail

ORDER_ID="${1:?usage: retry-sync-ssh.sh <orderId>}"
SERVICE="${SERVICE:-Main Service}"
ENVIRONMENT="${ENVIRONMENT:-production}"

railway ssh --service "$SERVICE" --environment "$ENVIRONMENT" -- \
	"cd apps/zorgo_backend/services/main_service && pnpm retry:sync $ORDER_ID"
