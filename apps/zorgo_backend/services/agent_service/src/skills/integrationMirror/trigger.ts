import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { mirrorOrder, retractOrder } from "@zorgo/backend/integrations/outbound";
import { order as orderEvents, ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	events: [orderEvents.paid.name, orderEvents.canceled.name],
};

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { invokedBy } = context;
	if (invokedBy.type !== "event") return [];

	const { eventName, eventPayload } = invokedBy;
	const orderId = eventPayload.orderId as number;
	if (!orderId) return [];

	try {
		if (eventName === orderEvents.paid.name) {
			// order.paid fires on every settled charge, including a partial payment on a
			// split order — mirroring waits for the order to actually be fully paid, same
			// gate the old direct call sites used (orderStatus === PAID / isFullyPaid).
			const order = await fetchOrder(orderId);
			if (order?.order_status !== ORDER_STORE_CONSTANTS.ORDER_STATUS.PAID) return [];
			await mirrorOrder(orderId);
		} else if (eventName === orderEvents.canceled.name) {
			await retractOrder(orderId);
		}
		return [];
	} catch (err) {
		const reason = err instanceof Error ? err.message : String(err);
		return [{ severity: "warning", skillData: { orderId, eventName, errors: [reason] } }];
	}
}
