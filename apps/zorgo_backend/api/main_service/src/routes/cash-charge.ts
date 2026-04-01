/**
 * Cash Charge endpoint for POS cash payments
 * Records a cash payment against an order without Stripe involvement
 */

import express from "express";
import { supabase } from "../../lib/clients";
import { getOrderCharges } from "@zorgo/universal";
import { getOrderRow } from "@zorgo/universal/utils/orderUtils";
import { trackServerInteraction } from "@zorgo/backend";
import { notifyZorgoEvent } from "../../lib/notifyZorgoEvent";
import { getOrder } from "@zorgo/universal";
import { calculateCharges } from "../../lib/utils";
const router = express.Router();

router.post("/", async (req: any, res: any) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount = 0, sessionId } = req.body;

		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		// 1. Fetch full order (charge_status is now correctly mapped by getOrder)
		const order = await getOrder(orderId, supabase);
		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}

		// 2. Sum only settled charges (status 1) — same filter CPI uses
		const amountPaid = order.charges
			.filter((c) => c.charge_status === 1)
			.reduce((sum, c) => sum + (c.subtotal || 0), 0);

		const orderSubtotal = order.subtotal || 0;
		const remainingBalance = orderSubtotal - amountPaid;

		// 3. Determine charge amount — cap at remaining to prevent overcharging
		const chargeAmount = amount ? Math.min(amount, remainingBalance) : remainingBalance;

		// 4. Validations
		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		if (chargeAmount <= 0) {
			return res.status(400).json({ error: "Invalid payment amount." });
		}

		// 5. Authoritative charge calculation via shared function (Math.round, consistent with CPI)
		const charge = await calculateCharges(order, tipAmount, chargeAmount);

		// 6. Insert cash charge — immediately settled (status 1), no processing fee
		const { data: chargeData, error: chargeError } = await supabase
			.from("charges")
			.insert([
				{
					order_id: orderId,
					total: charge.total,
					subtotal: charge.subtotal,
					tax: charge.tax,
					tip: charge.tip,
					discount: charge.discount || 0,
					service_fee: 0, // cash has no card-processing fee
					charge_id: `cash_${orderId}_${Date.now()}`,
					charge_status: 1,
					payment_method: "cash",
					...(sessionId ? { drawer_session_id: sessionId } : {}),
				},
			])
			.select("id")
			.single();

		if (chargeError) throw chargeError;

		// 7. Check if order is fully paid and update status
		const newAmountPaid = amountPaid + charge.subtotal;
		const isFullyPaid = newAmountPaid >= orderSubtotal;

		const { error: statusError } = await supabase
			.from("orders")
			.update({
				order_status: isFullyPaid ? 6 : 7, // 6 = paid, 7 = partially_paid
			})
			.eq("order_id", orderId);

		if (statusError) {
			console.error(
				"[CASH-CHARGE] Failed to update order status:",
				statusError
			);
		}

		if (isFullyPaid) {
			const { data: orderPlacedInteraction } = await supabase
				.from("interactions")
				.select("anonymous_id, customer_id, franchise_id, location_id")
				.eq("event_name", "order_placed")
				.eq("properties->content->>order_id", String(orderId))
				.order("timestamp", { ascending: false })
				.limit(1)
				.single();

			trackServerInteraction(
				supabase,
				"order_completed",
				"pos",
				{
					order_id: orderId,
					customer_id: orderPlacedInteraction?.customer_id || undefined,
					anonymous_id: orderPlacedInteraction?.anonymous_id || undefined,
					payment_method: "cash",
				},
				{
					anonymous_id: orderPlacedInteraction?.anonymous_id || undefined,
					customer_id: orderPlacedInteraction?.customer_id || undefined,
					franchise_id: orderPlacedInteraction?.franchise_id || undefined,
					location_id: orderPlacedInteraction?.location_id || undefined,
				},
			);

			if (orderPlacedInteraction?.franchise_id) {
				notifyZorgoEvent(
					"order.completed",
					Number(orderPlacedInteraction.franchise_id),
					{
						order_id: orderId,
						payment_method: "cash",
						customer_id: orderPlacedInteraction.customer_id || undefined,
						anonymous_id: orderPlacedInteraction.anonymous_id || undefined,
					},
				);
			}
		}

		res.json({
			success: true,
			charge: chargeData,
			amount: charge.total,
			remainingBalance: orderSubtotal - newAmountPaid,
			isFullyPaid,
		});
	} catch (error: any) {
		console.error("[CASH-CHARGE] Error:", error.message);
		res.status(500).json({ error: error.message });
	}
});

// OPTIONS handler for CORS
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
