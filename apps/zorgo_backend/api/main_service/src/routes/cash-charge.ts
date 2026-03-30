import express from "express";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "../../lib/trackInteraction";
import { getOrder } from "@zorgo/universal";

const router = express.Router();

router.post("/", async (req: any, res: any) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount = 0, sessionId } = req.body;

		console.log("params from cash-charge.ts", JSON.stringify(req.body));
		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		const order = await getOrder(orderId, supabase);
		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}

		const {
			total: orderTotal,
			subtotal: orderSubtotal,
			tax: orderTax,
			service_fee: orderFee,
			discount: orderDiscount,
		} = order;

		console.log("for claude: logging whole order object", JSON.stringify(order));

		console.log("deconstructed params from cash-charge.ts", JSON.stringify({ orderTotal, orderSubtotal, orderTax, orderFee }));

		const settledCharges = order.charges.filter((c) => c.charge_status === 1);


		console.log("settledCharges", JSON.stringify(settledCharges));
		const amountAlreadyPaid = settledCharges.reduce(
			(sum, c) => sum + ((c.total ?? 0) - (c.tip ?? 0)),
			0
		);
		console.log("amountAlreadyPaid", amountAlreadyPaid);
		const remainingBalance = orderTotal! - amountAlreadyPaid;

		console.log("remainingBalance", remainingBalance);

		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		const chargeAmount = amount
			? Math.min(amount, remainingBalance)
			: remainingBalance;

		if (chargeAmount <= 0) {
			return res.status(400).json({ error: "Invalid payment amount." });
		}

		// bucket-fill left to right: subtotal → tax → service_fee
		const subtotalAlreadyCharged = settledCharges.reduce((sum, c) => sum + (c.subtotal ?? 0), 0);
		const taxAlreadyCharged = settledCharges.reduce((sum, c) => sum + (c.tax ?? 0), 0);
		const feeAlreadyCharged = settledCharges.reduce((sum, c) => sum + (c.service_fee ?? 0), 0);

		let remaining = chargeAmount;


		const effectiveSubtotal = (orderSubtotal ?? 0) - (orderDiscount ?? 0);

		const chargeSubtotal = Math.min(remaining, effectiveSubtotal - subtotalAlreadyCharged);


		remaining -= chargeSubtotal;

		const chargeTax = Math.min(remaining, (orderTax ?? 0) - taxAlreadyCharged);
		remaining -= chargeTax;

		const chargeFee = Math.min(remaining, (orderFee ?? 0) - feeAlreadyCharged);

		const chargeTotal = chargeAmount + tipAmount;

		console.log("bucket-filling params: remaining, chargeSubtotal, chargeTax, chargeFee", JSON.stringify({ remaining, chargeSubtotal, chargeTax, chargeFee }));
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
		const isFullyPaid = newAmountPaid >= orderTotal!;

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
			remainingBalance: orderTotal! - newAmountPaid,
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