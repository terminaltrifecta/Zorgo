import type { Order } from "../interfaces";

/** Matches `order_types.order_type_id` in Supabase. */
export const ORDER_TYPE_TAKEOUT = 2;
export const ORDER_TYPE_DELIVERY = 3;

/** Same threshold as backend `orderTimeRequestedToDbTimestamptz` for scheduled pickup. */
export const SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS = 1_000_000_000;

/**
 * Returns whether the cart order has catering fulfillment details filled
 * (pickup store + scheduled time, or delivery address + hub location + scheduled time).
 */
export function isCateringFulfillmentComplete(
	order: Order,
	franchiseLocationIds: number[],
): boolean {
	const scheduled =
		order.time_requested != null &&
		order.time_requested >= SCHEDULED_TIME_REQUESTED_MIN_UNIX_SECONDS;

	const locationOk =
		order.location_id > 0 &&
		(franchiseLocationIds.length === 0
			? true
			: franchiseLocationIds.includes(order.location_id));

	if (!scheduled || !locationOk) return false;

	if (order.type_id === ORDER_TYPE_TAKEOUT) {
		return true;
	}

	if (order.type_id === ORDER_TYPE_DELIVERY) {
		return Boolean(order.delivery_address?.trim());
	}

	return false;
}
