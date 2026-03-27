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

const router = express.Router();

router.post("/", async (req: any, res: any) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount = 0 } = req.body;

		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		// 1. Get order and existing charges
		const [charges, orderRow] = await Promise.all([
			getOrderCharges(orderId, supabase),
			getOrderRow(orderId, supabase),
		]);

		// 2. Calculate remaining balance
		const amountPaid = charges.reduce(
			(sum, charge) => sum + (charge.subtotal || 0),
			0
		);
		const remainingBalance = (orderRow.subtotal || 0) - amountPaid;

		// 3. Determine charge amount
		const chargeAmount = amount || remainingBalance;

		// 4. Validations
		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		if (chargeAmount <= 0) {
			return res.status(400).json({ error: "Invalid payment amount." });
		}

		if (chargeAmount > remainingBalance) {
			return res.status(400).json({
				error: "Amount exceeds remaining balance",
				remainingBalance,
			});
		}

		// 5. Calculate tax and totals
		const subtotal = chargeAmount;
		const tax = Math.floor(subtotal * 0.06);
		const tip = tipAmount;
		const total = subtotal + tax + tip;

		// 6. Insert cash charge into database
		const { data: chargeData, error: chargeError } = await supabase
			.from("charges")
			.insert([
				{
					order_id: orderId,
					total,
					subtotal,
					tax,
					tip,
					discount: 0,
					service_fee: 0, // No service fee for cash
					charge_id: `cash_${orderId}_${Date.now()}`, // Generate unique cash charge ID
					charge_status: 1, // 1 = complete
				},
			])
			.select("id")
			.single();

		if (chargeError) throw chargeError;

		// 7. Check if order is fully paid and update status
		const newAmountPaid = amountPaid + subtotal;
		const orderTotal = orderRow.subtotal || 0;
		const isFullyPaid = newAmountPaid >= orderTotal;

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
			chargeId: chargeData.id,
			amount: total,
			remainingBalance: orderTotal - newAmountPaid,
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
