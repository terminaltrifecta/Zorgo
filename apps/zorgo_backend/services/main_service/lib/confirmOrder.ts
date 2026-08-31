import { Access, authorize, ORDER_STORE_CONSTANTS, Order, updateOrder } from "@zorgo/universal";
import { createBackendLog, order as orderEvents } from "@zorgo/backend/log";
import { chargeCateringOrder } from "./cateringCharge";
import { franchiseOfLocation } from "./locations";
import { supabase } from "./clients";

const backendEvent = createBackendLog("main_service");

export type ConfirmOrderResult =
	| { status: 403; body: { error: string } }
	| { status: 400; body: { error: string } }
	| { status: 402; body: { error: string; code?: string; declineCode?: string } }
	| { status: 200; body: { success: true; paymentIntentId?: string } };

/**
 * The one path that promotes an order past request/staging, whether the caller is a POS
 * device, a signed-in dashboard user, or an emailed link resolved to a real access. Auth,
 * guards, the charge, and the event emit all live here so nothing calls `chargeCateringOrder`
 * on its own.
 */
export async function confirmOrder(order: Order, access: Access | undefined): Promise<ConfirmOrderResult> {
	const franchiseId = await franchiseOfLocation(order.location_id);

	if (
		!authorize(access, {
			capability: "catering.confirm",
			franchiseId,
			locationId: order.location_id,
			portal: true,
		})
	) {
		return { status: 403, body: { error: "Forbidden" } };
	}

	if (
		order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.CANCELLED ||
		order.order_status === ORDER_STORE_CONSTANTS.ORDER_STATUS.COMPLETED
	) {
		return { status: 400, body: { error: "Cannot confirm a cancelled or completed order" } };
	}

	const promotableStatus = order.is_catering
		? ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED
		: ORDER_STORE_CONSTANTS.ORDER_STATUS.STAGING;
	if (order.order_status !== promotableStatus) {
		return { status: 200, body: { success: true } }; // already promoted, no-op
	}

	if (order.is_catering) {
		if (!franchiseId) {
			return { status: 400, body: { error: "Franchise context required to confirm catering order." } };
		}

		const charged = await chargeCateringOrder(order, Number(franchiseId));
		if ("error" in charged) return { status: 402, body: charged };

		backendEvent.info(orderEvents.catering.confirmed, {
			orderId: order.order_id,
			franchiseId: Number(franchiseId),
			locationId: order.location_id,
			...(access?.type === "device"
				? { via: "pos" as const, deviceId: access.deviceId }
				: { via: "dashboard" as const, userId: access?.userId }),
		});
		return { status: 200, body: { success: true, paymentIntentId: charged.paymentIntentId } };
	}

	await updateOrder(order.order_id, { order_status: ORDER_STORE_CONSTANTS.ORDER_STATUS.PENDING }, supabase);
	return { status: 200, body: { success: true } };
}
