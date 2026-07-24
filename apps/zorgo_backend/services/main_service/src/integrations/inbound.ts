import type { IntegrationProvider } from "@zorgo/universal";
import { markKitchenDone, voidOrder } from "@zorgo/backend/orders/status";
import { supabase } from "../../lib/clients";

// Inbound echoes from a provider, applied synchronously. These call the shared
// order floor directly (not the HTTP routes), so they never emit an outbound
// retract — the provider already made the change on its side.

export async function resolveOrderId(
	provider: IntegrationProvider,
	externalOrderId: string,
): Promise<number | null> {
	const { data } = await supabase
		.from("integration_orders")
		.select("order_id")
		.eq("provider", provider)
		.eq("external_order_id", externalOrderId)
		.maybeSingle();
	return data?.order_id ?? null;
}

// Provider marked the ticket done → mark the kitchen done. markKitchenDone is
// idempotent and refuses if the order is already canceled (D9).
export async function completeOrder(orderId: number): Promise<void> {
	await markKitchenDone(orderId);
}

// Provider canceled the fulfillment → cancel our order. Money is deliberately
// untouched: a provider echo decides the order's terminal state (D9), never the
// refund. Refunds stay an explicit Zorgo action so a mis-tap on a Square tablet
// can't move a catering-sized amount unattended.
// Idempotent via the mapping's sync_status.
export async function cancelOrder(orderId: number, provider: IntegrationProvider): Promise<void> {
	const { data: row } = await supabase
		.from("integration_orders")
		.select("sync_status")
		.eq("order_id", orderId)
		.eq("provider", provider)
		.maybeSingle();
	if (row?.sync_status === "canceled") return;

	await voidOrder(orderId);
	await supabase
		.from("integration_orders")
		.update({ sync_status: "canceled", updated_at: new Date().toISOString() })
		.eq("order_id", orderId)
		.eq("provider", provider);
}
