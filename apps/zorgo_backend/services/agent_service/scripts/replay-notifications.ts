/**
 * Re-runs order-notifications for one order, for when the original fan-out was lost —
 * handleTriggerJob swallows per-skill errors, so a failed run leaves no job to retry.
 *
 * Calls the skill directly rather than re-emitting: emitAgentEvent debounces on
 * `${eventName}:${orderId}` for an hour, which would silently drop the re-emit.
 *
 * `--staff-only` suppresses the customer's copy, for when only the staff half was lost.
 *
 * Run: pnpm replay:notifications <orderCode|orderId> [eventName] [--staff-only]
 */
import { createBackendSupabase } from "@zorgo/backend";
import { order as orderEvents } from "@zorgo/universal";
import { runAgentTriggerJob } from "../src/engine/triggerWorker";

const argv = process.argv.slice(2);
const staffOnly = argv.includes("--staff-only");
const [ref, eventName = orderEvents.catering.requested.name] = argv.filter(
	(a) => !a.startsWith("--"),
);
if (!ref) {
	throw new Error(
		"usage: pnpm replay:notifications <orderCode|orderId> [eventName] [--staff-only]",
	);
}

// getFranchiseFeatureConfig reads the legacy notification_emails through the *anon* client,
// whose URL is NEXT_PUBLIC_SUPABASE_URL — point that at a branch and the staff list silently
// resolves empty while grants still come from prod. Refuse rather than half-send.
const anonUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (anonUrl && anonUrl !== process.env.SUPABASE_URL) {
	throw new Error(
		`NEXT_PUBLIC_SUPABASE_URL (${anonUrl}) != SUPABASE_URL (${process.env.SUPABASE_URL}); ` +
			"unset it so the staff list is read from the same database as the grants.",
	);
}

const supabase = createBackendSupabase("replay-notifications");

const byId = /^\d+$/.test(ref);
const { data: order, error } = await supabase
	.from("orders")
	.select("order_id, location_id, locations (franchise_id), customers (email)")
	.eq(byId ? "order_id" : "order_code", byId ? Number(ref) : ref)
	.single();
if (error || !order) throw new Error(`Order ${ref} not found: ${error?.message}`);

const franchiseId = (order.locations as unknown as { franchise_id: number } | null)?.franchise_id;
if (!franchiseId) throw new Error(`Location ${order.location_id} has no franchise`);

const customerEmail = (order.customers as unknown as { email: string | null } | null)?.email;

const startedAt = new Date().toISOString();
console.log(
	`[REPLAY] ${eventName} order=${order.order_id} franchise=${franchiseId}` +
		(staffOnly ? ` staff-only (holding back ${customerEmail ?? "no customer email"})` : ""),
);

await runAgentTriggerJob("order-notifications", {
	franchiseId,
	locationId: order.location_id,
	invokedBy: {
		type: "event",
		eventName,
		eventPayload: { orderId: order.order_id, ...(staffOnly && { staffOnly: true }) },
	},
});

// The skill logs failures instead of throwing, so the alert row is the only honest
// signal that the sends happened. No row at all means onTrigger threw.
const { data: alert } = await supabase
	.from("agent_alerts")
	.select("id, severity, skill_data")
	.eq("skill_id", "order-notifications")
	.eq("franchise_id", franchiseId)
	.gte("created_at", startedAt)
	.order("created_at", { ascending: false })
	.limit(1)
	.maybeSingle();

if (!alert) {
	console.error("[REPLAY] no alert row written — the skill threw, see the error above");
	process.exit(1);
}

const { sent = [], errors = [] } = alert.skill_data as { sent?: string[]; errors?: string[] };
console.log(`[REPLAY] severity=${alert.severity} sent=${sent.length}`, sent);

// Tripwire, not the guard — the guard is in the skill. This is here so a regression in it
// is loud on the next replay instead of quietly mailing a customer twice.
if (staffOnly && customerEmail && sent.includes(customerEmail)) {
	console.error(`[REPLAY] --staff-only but ${customerEmail} was mailed — guard is broken`);
	process.exit(1);
}

if (errors.length) {
	console.error("[REPLAY] errors:", errors);
	process.exit(1);
}
console.log("[REPLAY] done");
