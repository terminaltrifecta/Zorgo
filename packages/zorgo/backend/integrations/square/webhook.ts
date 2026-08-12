import { createHmac, timingSafeEqual } from "node:crypto";

export type InboundAction = "complete" | "cancel";

// Square signs each notification as HMAC-SHA256(signatureKey, notificationUrl + rawBody),
// base64, in the x-square-hmacsha256-signature header. Env is read per-call so
// tests can set it and a rotated key takes effect without a reload.
export function verify(rawBody: string, signature: string): boolean {
	const key = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY;
	const url = process.env.SQUARE_WEBHOOK_URL;
	if (!key || !url || !signature) return false;
	const expected = createHmac("sha256", key).update(url + rawBody).digest("base64");
	const a = Buffer.from(expected);
	const b = Buffer.from(signature);
	return a.length === b.length && timingSafeEqual(a, b);
}

// CANCELED wins (terminal), else a PREPARED/COMPLETED fulfillment is "done".
// Intermediate states (RESERVED) produce no action.
function actionFromStates(states: string[]): InboundAction | null {
	if (states.includes("CANCELED")) return "cancel";
	if (states.some((s) => s === "PREPARED" || s === "COMPLETED")) return "complete";
	return null;
}

// Parse an order.fulfillment.updated event into a canonical action, or null if
// it isn't one we act on. Verify the signature first.
export function parse(rawBody: string): { externalOrderId: string; action: InboundAction } | null {
	let payload: any;
	try {
		payload = JSON.parse(rawBody);
	} catch {
		return null;
	}
	if (payload?.type !== "order.fulfillment.updated") return null;

	const update = payload?.data?.object?.order_fulfillment_updated;
	const externalOrderId = update?.order_id;
	if (!externalOrderId) return null;

	const states = (update?.fulfillment_update ?? [])
		.map((u: any) => u?.new_state)
		.filter(Boolean);
	const action = actionFromStates(states);
	return action ? { externalOrderId, action } : null;
}
