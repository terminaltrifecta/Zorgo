#!/usr/bin/env bash
# Starts every backend service in one terminal. Ctrl-C stops all of them.
#   ./scripts/dev-backend.sh          gateway + main + agent + workers
#   ./scripts/dev-backend.sh --site   ...and zorgo_site on 3001
#
# ponytail: bash job control instead of concurrently/pm2 — `kill 0` on the process
# group is the entire supervisor. Reach for a real one only if you need per-service
# restarts or log files; `tsx watch` already handles reload.
set -uo pipefail
cd "$(dirname "$0")/.."

# Job control, so each `&` job leads its own process group and `kill -- -$!` takes the
# whole pnpm → tsx → node tree with it. Plain `kill $!` orphans the node grandchild,
# which then keeps the port bound after Ctrl-C.
set -m

# dotenv/config never overwrites a var that is already set, so exporting here beats
# each service's .env while those files stay accurate for Railway (where the
# railway.internal hostnames are the correct ones).
export MAIN_SERVICE_URL="http://localhost:4000"
export AGENT_SERVICE_URL="http://localhost:4001"
export BG_WORKERS_INTERNAL_URL="http://localhost:4002"

pids=()
alive() { for p in "${pids[@]}"; do kill -0 -- "-$p" 2>/dev/null && return 0; done; return 1; }
# HUP is the one that matters for a closed terminal: untrapped, bash dies without running
# EXIT and every service orphans into a group with no tty, which no later Ctrl-C can reach.
cleanup() {
	trap - INT TERM HUP EXIT
	for p in "${pids[@]}"; do kill -- "-$p" 2>/dev/null; done
	# agent_service's shutdown waits on server.close(), which never fires while a keep-alive
	# socket is open. Escalate rather than leave a half-dead process holding its port.
	for _ in $(seq 20); do alive || break; sleep 0.25; done
	alive && for p in "${pids[@]}"; do kill -KILL -- "-$p" 2>/dev/null; done
	wait 2>/dev/null
}
trap cleanup INT TERM HUP EXIT

run() { # name port dir
	(cd "$3" && PORT="$2" pnpm dev 2>&1 | sed -u "s/^/[$1] /") &
	pids+=("$!")
}

run gateway 3000 apps/zorgo_backend/services/gateway
run main    4000 apps/zorgo_backend/services/main_service
run agent   4001 apps/zorgo_backend/services/agent_service
# 4002, not the .env's 4000 — background_workers and main_service both declare 4000.
run workers 4002 apps/zorgo_backend/services/background_workers

if [ "${1:-}" = "--site" ]; then
	run site 3001 apps/zorgo_site
fi

wait
