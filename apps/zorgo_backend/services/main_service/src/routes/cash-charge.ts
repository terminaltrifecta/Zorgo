import { Hono } from "hono";
import { supabase } from "../../lib/clients";
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import { allocateChargeLegs, trackOrderCompleted, getChargeAmount, getRemainingBalance, getAmountAlreadyPaid, getSettledCharges, updateOrderStatus } from "../../lib/utils";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";
import { log } from "../server";
import { mirrorOrder } from "@zorgo/backend/integrations/outbound";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const { orderId, amount, tipAmount = 0, sessionId } = await c.req.json();
	if (!orderId) return c.json({ error: "Missing orderId" }, 400);

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const settledCharges = getSettledCharges(order);
	const amountAlreadyPaid = getAmountAlreadyPaid(settledCharges);
	const remainingBalance = getRemainingBalance(order, amountAlreadyPaid);
	if (remainingBalance <= 0) return c.json({ error: "Order is already paid in full." }, 400);

	const chargeAmount = getChargeAmount(amount, remainingBalance);
	if (chargeAmount <= 0) return c.json({ error: "Invalid payment amount." }, 400);

	const { chargeSubtotal, chargeTax, chargeFee } = allocateChargeLegs(chargeAmount, order, settledCharges);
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
			charge_id: `cash_${orderId}_${Date.now()}`,
			charge_status: 1,
			payment_method: "cash",
			...(sessionId ? { drawer_session_id: sessionId } : {}),
		}])
		.select("id")
		.single();
	if (chargeError) throw chargeError;

	const newAmountPaid = amountAlreadyPaid + chargeAmount;
	const isFullyPaid = newAmountPaid >= order.total!;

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
		remainingBalance: order.total! - newAmountPaid,
		isFullyPaid,
	});
});

export default app;
