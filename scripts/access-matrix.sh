#!/usr/bin/env bash
# Print the capability matrix for a seeded dev user at a given franchise.
#
#   ./scripts/access-matrix.sh mixed 9001
#   ./scripts/access-matrix.sh mixed 9002      # same user, other franchise
#   ./scripts/access-matrix.sh mixed           # no franchise ⇒ every action denies
#   ./scripts/access-matrix.sh --check         # assert every seeded case, exit 1 on drift
#
# heldPages carry no franchise — they are the union over all of them, as the
# dashboard's middleware gates them. heldActions answer at franchiseId alone.
#
# Users come from supabase/seeds/mixed_role_dev.sql: mixed, scoped, ownerb, staffa.
#
# GET /dev/access/matrix cannot be reached from the browser address bar. It is on
# the gateway, not the site; it wants an Authorization header rather than cookies;
# and the dashboard token it wants is not a cookie at all — AuthStore keeps it in
# memory and re-mints it every 15 minutes. So the three legs are done here:
# password login for a Supabase token, exchange that for a dashboard token, then
# ask the matrix.
set -euo pipefail

CHECK=0
[ "${1:-}" = "--check" ] && { CHECK=1; shift; }
USER_PREFIX="${1:-mixed}"
FRANCHISE="${2:-}"

: "${SUPABASE_URL:=https://vbckgqsphaytqchptzmb.supabase.co}"
: "${SUPABASE_ANON_KEY:=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZiY2tncXNwaGF5dHFjaHB0em1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyODAyODMsImV4cCI6MjEwMDg1NjI4M30.41gvXK6Fwwe50XjEOshs9sArDjbcKt8B8IebQt0oWOA}"
: "${GATEWAY_URL:=http://localhost:3000}"
: "${DEV_PASSWORD:=zorgo-dev-password}"

login() { # user prefix → dashboard token
	local supabase_token
	supabase_token=$(
		curl -fsS -X POST "$SUPABASE_URL/auth/v1/token?grant_type=password" \
			-H "apikey: $SUPABASE_ANON_KEY" -H "Content-Type: application/json" \
			-d "{\"email\":\"$1@zorgo.test\",\"password\":\"$DEV_PASSWORD\"}" |
			jq -re .access_token
	) || { echo "login failed for $1@zorgo.test — is the seed applied?" >&2; exit 1; }

	curl -fsS -X POST "$GATEWAY_URL/auth/dashboard-token" \
		-H "Authorization: Bearer $supabase_token" | jq -re .token ||
		{ echo "dashboard-token failed — is the gateway up on $GATEWAY_URL, with the branch's SUPABASE_JWT_SECRET?" >&2; exit 1; }
}

dashboard_token=$(login "$USER_PREFIX")

matrix() { # franchiseId → the /matrix data object
	local url="$GATEWAY_URL/dev/access/matrix"
	[ -n "$1" ] && url="$url?franchiseId=$1"
	curl -fsS "$url" -H "Authorization: Bearer $dashboard_token" | jq '.data'
}

if [ "$CHECK" != 1 ]; then
	echo "── $USER_PREFIX@zorgo.test ${FRANCHISE:+at franchise $FRANCHISE}"
	matrix "$FRANCHISE"
	exit 0
fi

# ── --check ──────────────────────────────────────────────────────────────────
# What each seeded account must answer, per supabase/seeds/mixed_role_dev.sql.
# Actions are compared as a sorted set, so a capability added to CAPABILITIES
# without a role decision fails here rather than silently widening someone.
STAFF="catering.view,notifications.manage_self,orders.view"
MANAGER="catering.confirm,$STAFF,orders.modify,orders.refund"
ALL="catering.confirm,catering.view,menu.edit,notifications.manage_self,orders.modify,orders.refund,orders.view,promotions.edit,staff.manage"

fail=0
check() { # label user franchise expected-role expected-actions
	local out role acts
	dashboard_token=$(login "$2")
	out=$(matrix "$3")
	role=$(jq -r '.roleAtFranchise // "null"' <<<"$out")
	acts=$(jq -r '.heldActions | sort | join(",")' <<<"$out")
	if [ "$role" = "$4" ] && [ "$acts" = "$(tr ',' '\n' <<<"$5" | sort | paste -sd,)" ]; then
		printf 'PASS  %s\n' "$1"
	else
		printf 'FAIL  %s\n        role    want=%s got=%s\n        actions want=%s\n                got =%s\n' \
			"$1" "$4" "$role" "$5" "$acts"
		fail=1
	fi
}

check "mixed @9001 — owner"                  mixed    9001 owner   "$ALL"
check "mixed @9002 — staff, same user"       mixed    9002 staff   "$STAFF"
check "scoped @9001 — manager"               scoped   9001 manager "$MANAGER"
check "ownerb @9002 — owner"                 ownerb   9002 owner   "$ALL"
check "ownerb @9001 — no grant there"        ownerb   9001 null    ""
check "staffa @9001 — staff + grant"         staffa   9001 staff   "catering.confirm,$STAFF"
check "devadmin @9001 — portal admin"        devadmin 9001 null    "$ALL"
check "mixed — no franchise ⇒ all deny"      mixed    ""   null    ""

exit $fail
