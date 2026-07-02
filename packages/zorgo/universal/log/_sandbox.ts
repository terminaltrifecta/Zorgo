/**
 * ZOR-277 chunk 1 verification.
 *
 * Run with: pnpm tsx packages/zorgo/universal/log/_sandbox.ts
 * Requires env: SUPABASE_URL, SUPABASE_ANON_KEY (or service role; row insert is RLS-gated).
 *
 * Confirms: descriptors carry typed payloads, log.info emits to `events`, invalid payloads drop silently.
 */
import { createLog, events } from ".";

const log = createLog({
	source: "backend",
	getContext: () => ({ franchise_id: 1, location_id: 1 }),
});

log.info(events.order.placed, { orderId: 999, total: 42.5, itemCount: 3 });
log.error(
	events.api.supabase_failed,
	{ table: "orders", op: "insert", code: "PGRST", message: "demo" },
	new Error("demo stack"),
);
// invalid payload — should console.error + drop, not throw
// @ts-expect-error intentional bad payload
log.info(events.order.placed, { orderId: "nope" });

console.log("sandbox emitted: check events table for source='backend' rows");
