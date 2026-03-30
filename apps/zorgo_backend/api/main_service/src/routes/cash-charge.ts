import express from "express";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "../../lib/trackInteraction";
import { getOrder } from "@zorgo/universal";
import { allocateChargeLegs } from "../../lib/utils";

const router = express.Router();

router.post("/", async (req: any, res: any) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount = 0, sessionId } = req.body;


		// guards
		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		const order = await getOrder(orderId, supabase);
		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}

		// get amount already paid
		const settledCharges = order.charges.filter((c) => c.charge_status === 1);

		const amountAlreadyPaid = settledCharges.reduce(
			(sum, c) => sum + ((c.total ?? 0) - (c.tip ?? 0)),
			0
		);

		// get difference between order total and amount already paid
		const remainingBalance = order.total! - amountAlreadyPaid;

		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		// charge em whats left
		const chargeAmount = amount
			? Math.min(amount, remainingBalance)
			: remainingBalance;


		// guard for invalid payment
		if (chargeAmount <= 0) {
			return res.status(400).json({ error: "Invalid payment amount." });
		}


		const { chargeSubtotal, chargeTax, chargeFee } = allocateChargeLegs(
			chargeAmount,
			order!,
			settledCharges
		);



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

		console.log("newAmountPaid", newAmountPaid);
		console.log("isFullyPaid", isFullyPaid);

		const { error: statusError } = await supabase
			.from("orders")
			.update({ order_status: isFullyPaid ? 6 : 7 })
			.eq("order_id", orderId);

		if (statusError) {
			console.error("[CASH-CHARGE] Failed to update order status:", statusError);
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
		}

		res.json({
			success: true,
			charge: chargeData,
			amount: chargeTotal,
			remainingBalance: order.total! - newAmountPaid,
			isFullyPaid,
		});
	} catch (error: any) {
		console.error("[CASH-CHARGE] Error:", error.message);
		res.status(500).json({ error: error.message });
	}
});

router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;