import express from "express";
import { supabase } from "../../lib/clients";
import {
	calculateCharges,
	createPaymentIntent,
	getStripeAccountIdForLocation,
} from "../../lib/utils";
import { getOrder, getOrderCharges } from "@zorgo/universal";
import { getOrderRow } from "@zorgo/universal/utils/orderUtils";

const router = express.Router();

router.post("/", async (req: any, res: any) => {
	// Standard CORS headers
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount: paymentAmount, tipAmount = 0 } = req.body;

		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		// 1. Fetch the full order from DB (includes promo_code for discount calculation)
		const order = await getOrder(orderId, supabase);
		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}

		// 2. Get existing charges to calculate remaining balance
		const existingCharges = await getOrderCharges(orderId, supabase);
		const amountPaid = existingCharges.reduce(
			(sum, charge) => sum + (charge.subtotal || 0),
			0
		);

		// Use order.subtotal for remaining balance calculation
		const orderSubtotal = order.subtotal || 0;
		const remainingBalance = orderSubtotal - amountPaid;

		// 3. Determine how much to charge (use provided amount or remaining balance)
		const chargeSubtotal = paymentAmount || remainingBalance;

		// 4. Validations
		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		if (chargeSubtotal <= 0) {
			return res.status(400).json({ error: "Invalid payment amount." });
		}

		if (chargeSubtotal > remainingBalance) {
			return res.status(400).json({
				error: "Amount exceeds remaining balance",
				remainingBalance,
			});
		}

		// 5. Calculate charges using the shared logic (handles discount, tax, service fee)
		const charge = await calculateCharges(order, tipAmount, chargeSubtotal);

		// 6. Insert PENDING charge record (charge_id = null until webhook confirms)
		const { data: pendingCharge, error: chargeError } = await supabase
			.from("charges")
			.insert([{
				order_id: orderId,
				subtotal: charge.subtotal,
				tax: charge.tax,
				tip: charge.tip,
				discount: charge.discount || 0,
				service_fee: charge.service_fee,
				total: charge.total,
				charge_id: null, // Pending until webhook confirms payment
			}])
			.select("id")
			.single();

		if (chargeError) {
			console.error("[PAYMENT] Failed to insert pending charge:", chargeError);
			throw new Error("Failed to create pending charge record");
		}

		console.log(`[PAYMENT] Created pending charge ${pendingCharge.id} for order ${orderId}`);

		// 7. Get Stripe account for the location
		const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);

		// 8. Create Stripe Payment Intent with pending charge ID in metadata
		const paymentIntent = await createPaymentIntent(
			charge.total!, // Total includes subtotal + tax + service fee + tip
			order.location_id,
			order.method_id,
			stripeAccountId,
			orderId,
			pendingCharge.id,
			tipAmount
		);

		res.json({
			clientSecret: paymentIntent.client_secret,
			id: paymentIntent.id,
			pendingChargeId: pendingCharge.id,
			charges: charge, // Return full breakdown to client
			remainingBalance: remainingBalance - chargeSubtotal,
		});
	} catch (error: any) {
		console.error("[PAYMENT] Payment intent error:", error.message);
		res.status(500).json({ error: error.message });
	}
});

// OPTIONS handler
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
