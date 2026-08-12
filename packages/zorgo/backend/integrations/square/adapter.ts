import type { IntegrationProvider, Order } from "../../../universal/interfaces";
import { fetchOrder } from "../../orders/fetch";
import { createBackendSupabase } from "../../supabase";
import { activeAccessToken } from "../connection";
import { buildSquareOrder } from "./translate";
import { SQUARE_HOST, SQUARE_VERSION } from "./oauth";

const supabase = createBackendSupabase("zorgo-integrations");

// This module's identity in every provider-keyed row. Copying this file for a
// new provider means changing one line, not hunting six string literals.
const PROVIDER: IntegrationProvider = "square";

// ── Square Orders/Payments API ────────────────────────────────────────────────
// Thin authed wrapper; callers own the request bodies.
async function squareFetch(token: string, method: string, path: string, body?: unknown): Promise<any> {
	const res = await fetch(`${SQUARE_HOST}${path}`, {
		method,
		headers: {
			Authorization: `Bearer ${token}`,
			"Square-Version": SQUARE_VERSION,
			"Content-Type": "application/json",
		},
		...(body ? { body: JSON.stringify(body) } : {}),
	});
	// A gateway error or a 204 can carry a non-JSON body; surface the status
	// rather than a parse error that hides which call failed.
	const text = await res.text();
	let json: any = {};
	try {
		json = text ? JSON.parse(text) : {};
	} catch {
		throw new Error(`Square ${method} ${path} returned ${res.status} with a non-JSON body`);
	}
	if (!res.ok) throw new Error(`Square ${method} ${path} failed: ${JSON.stringify(json.errors ?? json)}`);
	return json;
}

// ── Target resolution ─────────────────────────────────────────────────────────
async function resolveTarget(order: Order, provider: IntegrationProvider) {
	const { data: li } = await supabase
		.from("location_integrations")
		.select("external_location_id, connection_id")
		.eq("location_id", order.location_id)
		.eq("provider", provider)
		.eq("enabled", true)
		.maybeSingle();
	if (!li) throw new Error(`No enabled ${provider} integration for location ${order.location_id}`);

	const { data: conn } = await supabase
		.from("integration_connections")
		.select("id, provider, access_token, refresh_token, token_expires_at")
		.eq("id", li.connection_id)
		.maybeSingle();
	if (!conn?.access_token || !conn.refresh_token)
		throw new Error(`Missing ${provider} tokens for connection ${li.connection_id}`);

	const token = await activeAccessToken(conn as any);
	return { externalLocationId: li.external_location_id as string, token };
}

// ── Actions ───────────────────────────────────────────────────────────────────
// Returns the external id so the worker can emit integration.pushed in one place.
export async function mirror(orderId: number): Promise<{ externalId: string } | void> {
	const { data: existing } = await supabase
		.from("integration_orders")
		.select("sync_status")
		.eq("order_id", orderId)
		.eq("provider", PROVIDER)
		.maybeSingle();
	if (existing?.sync_status === "synced") return; // already mirrored

	const order = await fetchOrder(orderId);
	if (!order) throw new Error(`Order ${orderId} not found`);

	const { externalLocationId, token } = await resolveTarget(order, PROVIDER);
	const body = buildSquareOrder(order, externalLocationId);

	const { order: created } = await squareFetch(token, "POST", "/v2/orders", {
		idempotency_key: `push:${orderId}`,
		order: body,
	});
	// Pay Square's own computed total — it summed the fixed amounts we sent, so
	// this equals what Stripe collected and always settles.
	await squareFetch(token, "POST", "/v2/payments", {
		idempotency_key: `pay:${orderId}`,
		source_id: "EXTERNAL",
		amount_money: created.total_money,
		order_id: created.id,
		location_id: externalLocationId,
		external_details: { type: "CARD", source: "Zorgo" },
	});

	await supabase.from("integration_orders").upsert(
		{
			order_id: orderId,
			provider: PROVIDER,
			external_order_id: created.id,
			external_version: created.version,
			sync_status: "synced",
			synced_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
		},
		{ onConflict: "order_id,provider" },
	);

	return { externalId: created.id };
}

export async function retract(orderId: number): Promise<void> {
	const { data: row } = await supabase
		.from("integration_orders")
		.select("external_order_id, sync_status")
		.eq("order_id", orderId)
		.eq("provider", PROVIDER)
		.maybeSingle();
	if (!row || row.sync_status === "canceled") return; // nothing mirrored, or already retracted

	const order = await fetchOrder(orderId);
	if (!order) throw new Error(`Order ${orderId} not found`);
	const { token } = await resolveTarget(order, PROVIDER);

	// Refund the external tender so the seller's Square ledger reflects the real
	// refund, then cancel the fulfillment so it clears the KDS.
	const { order: squareOrder } = await squareFetch(token, "GET", `/v2/orders/${row.external_order_id}`);
	for (const tender of squareOrder.tenders ?? []) {
		if (!tender.payment_id) continue;
		await squareFetch(token, "POST", "/v2/refunds", {
			idempotency_key: `refund:${orderId}:${tender.payment_id}`,
			payment_id: tender.payment_id,
			amount_money: tender.amount_money,
		});
	}
	const open = (squareOrder.fulfillments ?? []).filter((f: any) => f.state !== "CANCELED");
	if (open.length) {
		await squareFetch(token, "PUT", `/v2/orders/${row.external_order_id}`, {
			idempotency_key: `cancel:${orderId}:${squareOrder.version}`,
			order: { version: squareOrder.version, fulfillments: open.map((f: any) => ({ uid: f.uid, state: "CANCELED" })) },
		});
	}

	await supabase
		.from("integration_orders")
		.update({ sync_status: "canceled", updated_at: new Date().toISOString() })
		.eq("order_id", orderId)
		.eq("provider", PROVIDER);
}
