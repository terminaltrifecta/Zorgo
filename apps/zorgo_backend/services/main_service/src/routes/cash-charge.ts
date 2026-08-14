import { Hono } from "hono";
import { supabase } from "../../lib/clients";
import { fetchOrder } from "../../lib/orders";
import { allocateChargeLegs, trackOrderCompleted, getChargeAmount, getRemainingBalance, updateOrderStatus } from "../../lib/utils";
import { getAmountAlreadyPaid, getSuccessfulCharges } from "@zorgo/universal/utils/priceUtils";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";
import { log } from "../server";
import { mirrorOrder } from "@zorgo/backend/integrations/outbound";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const { orderId, amount, tenderedCents, tipAmount = 0, sessionId, idempotencyKey } =
		await c.req.json();
	if (!orderId) return c.json({ error: "Missing orderId" }, 400);

	// Older POS builds don't send a key; they fall back to the previous scheme and
	// lose only retry dedupe, rather than failing every cash payment on deploy.
	const chargeKey = idempotencyKey || `cash_${orderId}_${Date.now()}`;

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const settledCharges = getSuccessfulCharges(order.charges ?? []);
	const amountAlreadyPaid = getAmountAlreadyPaid(order.charges ?? []);
	const remainingBalance = getRemainingBalance(order);

	// Checked before the paid-in-full guard: the client retries this call, and the
	// first attempt may have already closed the order.
	const alreadyApplied = settledCharges.find((c) => c.charge_id === chargeKey);
	if (alreadyApplied) {
		return c.json({
			success: true,
			charge: { id: alreadyApplied.id },
			amount: alreadyApplied.total,
			orderTotal: Number(order.total ?? 0),
			amountAlreadyPaid,
			remainingBalance,
			isFullyPaid: remainingBalance <= 0,
			duplicate: true,
		});
	}

	if (remainingBalance <= 0) return c.json({ error: "Order is already paid in full." }, 400);

	// A short tender pays part of the balance and leaves the rest owed.
	const requested = getChargeAmount(amount, remainingBalance);
	const chargeAmount =
		tenderedCents != null ? Math.min(requested, tenderedCents) : requested;
	if (chargeAmount <= 0) return c.json({ error: "Invalid payment amount." }, 400);

	const { chargeSubtotal, chargeTax, chargeFee, chargeDeliveryFee } = allocateChargeLegs(chargeAmount, order, settledCharges);
	const chargeTotal = chargeAmount + tipAmount;

	const { data: chargeData, error: chargeError } = await supabase
		.from("charges")
		.insert([{
			order_id: orderId,
			total: chargeTotal,
			subtotal: chargeSubtotal,
			tax: chargeTax,
			tip: tipAmount,
			discount: 0,
			service_fee: chargeFee,
			delivery_fee: chargeDeliveryFee || null,
			charge_id: chargeKey,
			charge_status: 1,
			payment_method: "cash",
			...(sessionId ? { drawer_session_id: sessionId } : {}),
		}])
		.select("id")
		.single();
	if (chargeError) throw chargeError;

	const newAmountPaid = amountAlreadyPaid + chargeAmount;
	const isFullyPaid = newAmountPaid >= Number(order.total ?? 0);

	await updateOrderStatus(supabase, orderId, isFullyPaid);
	if (isFullyPaid) {
		await trackOrderCompleted(supabase, orderId, "cash");
		deductInventoryForCompletedOrder(orderId).catch((err) =>
			log.error(err, `[INVENTORY] Deduction failed for order ${orderId}`),
		);
		mirrorOrder(orderId).catch((err) =>
			log.error(err, `[INTEGRATION] mirror enqueue failed for order ${orderId}`),
		);
	}

	return c.json({
		success: true,
		charge: chargeData,
		amount: chargeTotal,
		applied: chargeAmount,
		orderTotal: Number(order.total ?? 0),
		amountAlreadyPaid: newAmountPaid,
		remainingBalance: Number(order.total ?? 0) - newAmountPaid,
		isFullyPaid,
	});
});

export default app;
