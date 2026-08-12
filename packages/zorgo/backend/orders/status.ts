import { ORDER_STORE_CONSTANTS } from "../../universal/constants";
import { createBackendSupabase } from "../supabase";

const supabase = createBackendSupabase("zorgo-orders");

// Canonical order-status transitions, shared by the POS/KDS routes and by
// integration echoes. Callers own their own preconditions (auth, settled
// charges, resolution) — these are the transitions themselves.

export type KitchenDoneResult =
	| { ok: true; status: number; previousStatus?: number }
	| { ok: false; status: number };

// Idempotent: no-op if already done/completed, refuses if the order is canceled.
export async function markKitchenDone(orderId: number): Promise<KitchenDoneResult> {
	const { KITCHEN_DONE, COMPLETED, CANCELLED } = ORDER_STORE_CONSTANTS.ORDER_STATUS;

	const { data, error } = await supabase
		.from("orders")
		.select("order_status")
		.eq("order_id", orderId)
		.maybeSingle();
	if (error) throw error;
	if (!data) throw new Error(`Order ${orderId} not found`);

	const currentStatus = data.order_status;
	if (currentStatus === KITCHEN_DONE || currentStatus === COMPLETED) {
		return { ok: true, status: currentStatus };
	}
	if (currentStatus === CANCELLED) {
		return { ok: false, status: currentStatus };
	}

	await supabase
		.from("orders")
		.update({ order_status: KITCHEN_DONE })
		.eq("order_id", orderId)
		.throwOnError();
	return { ok: true, status: KITCHEN_DONE, previousStatus: currentStatus };
}

export async function voidOrder(orderId: number): Promise<void> {
	await supabase
		.from("orders")
		.update({ order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED })
		.eq("order_id", orderId)
		.throwOnError();
}
