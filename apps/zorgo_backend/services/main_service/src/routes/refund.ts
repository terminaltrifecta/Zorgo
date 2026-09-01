import { Hono } from "hono";
import { authorize, order as orderEvents } from "@zorgo/universal";
import { franchiseOfLocation } from "../../lib/locations";
import { supabase } from "../../lib/clients";
import { log, event as backendEvent } from "../server";
import {
	getStripeAccountIdForLocation,
	updateOrderStatusRefund,
	getSettledCharges,
	getAmountAlreadyPaid,
} from "../../lib/utils";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { refundChargeWithAmount, refundOrder } from "../../lib/refunds";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	let { orderId, chargeId, charge, amount, type } = await c.req.json();
	const auth = c.get("auth");

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	// Run here rather than as a requireAccess guard: the franchise is only knowable
	// from the order, and fetchOrder is the deepest select in the service — a guard
	// that re-fetched it would double the cost of every refund. One check covers
	// every branch below; the single-charge branch previously had none, so any
	// authenticated caller could refund any order.
	if (
		!authorize(auth, {
			capability: "orders.refund",
			franchiseId: await franchiseOfLocation(order.location_id),
			locationId: order.location_id,
		})
	) {
		return c.json({ error: "Forbidden" }, 403);
	}

	// Overcharge refund: refund (amount_paid - amount_due) across settled card charges
	if (type === "overcharge") {
		const charges = order.charges ?? [];
		const settledCharges = getSettledCharges({ charges } as any);
		const amountPaid = getAmountAlreadyPaid(settledCharges);
		const amountDue = Number(order.total ?? 0);

		if (amountPaid <= amountDue) return c.json({ error: "Order is not overpaid." }, 400);

		const refundAmount = amountPaid - amountDue;
		const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);

		let remaining = refundAmount;
		const refundableCharges = settledCharges
			.filter((c) => c.payment_method !== "cash" && !!c.charge_id)
			.sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime());

		for (const rc of refundableCharges) {
			if (remaining <= 0) break;
			const available = Math.max(0, Number(rc.total ?? 0) - Number(rc.tip ?? 0));
			if (available <= 0 || !rc.id || !rc.charge_id) continue;
			const amountForCharge = Math.min(available, remaining);
			await refundChargeWithAmount(rc, stripeAccountId, amountForCharge);
			remaining -= amountForCharge;
		}

		if (remaining > 0) {
			return c.json({ error: "Unable to refund the full overcharge amount." }, 500);
		}

		return c.json({
			success: true,
			message: `Refunded $${(refundAmount / 100).toFixed(2)} overcharge.`,
			refundedAmount: refundAmount,
		});
	}

	// Full order refund
	if (orderId && !chargeId) {
		try {
			await refundOrder(orderId);
		} catch (error: any) {
			log.error(error, "Refund error");
			return c.json({ error: error.message, message: "Please contact support." }, 500);
		}

		const refundFranchiseId = await franchiseOfLocation(order.location_id);
		if (refundFranchiseId) {
			backendEvent.info(orderEvents.canceled, {
				orderId,
				franchiseId: refundFranchiseId,
				locationId: order.location_id,
				reason: "refund",
			});
		}
		return c.json({ message: "Order refunded successfully" });
	}

	// Single charge refund (optionally partial by amount)
	if (orderId && (chargeId || charge)) {
		const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);

		const targetCharge =
			charge ??
			(order.charges ?? []).find(
				(rc: any) =>
					String(rc.id) === String(chargeId) ||
					String(rc.charge_id) === String(chargeId),
			);
		if (!targetCharge) return c.json({ error: "Charge not found on this order" }, 404);

		const result = await refundChargeWithAmount(
			targetCharge,
			stripeAccountId,
			typeof amount === "number" ? amount : undefined,
		);

		if (
			typeof amount === "number" &&
			amount < Math.max(0, Number(targetCharge.total ?? 0) - Number(targetCharge.tip ?? 0))
		) {
			await supabase.from("orders").update({ order_status: 8 }).eq("order_id", orderId);
		} else {
			await updateOrderStatusRefund(orderId, targetCharge.id ?? chargeId);
		}

		return c.json({
			success: true,
			message: `Refunded $${(result.refundedAmount / 100).toFixed(2)} to the original card.`,
			refund: result.refund,
			refundedAmount: result.refundedAmount,
		});
	}

	return c.json({ error: "Invalid request" }, 400);
});

export default app;
