import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	calculateCharges,
	createCharge,
	createPaymentIntent,
	getStripeAccountIdForLocation,
} from "../../lib/utils";
import { getOrder } from "@zorgo/universal";

const router = express.Router();

router.post("/", async (req: any, res: any) => {
	// Standard CORS headers
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount } = req.body;
		console.log("[CREATE-PAYMENT-INTENT] raw inputs:", { orderId, amount, tipAmount });

		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		// 1. Fetch the full order from DB (includes promo_code for discount calculation)
		const order = await getOrder(orderId, supabase);
		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}
		const amountPaid = order.charges.filter((charge) => charge.charge_status == 1).reduce(
			(sum, charge) => sum + (charge.subtotal || 0),
			0,
		);

		// Use order.subtotal for remaining balance calculation
		const orderSubtotal = order.subtotal || 0;
		const remainingBalance = orderSubtotal - amountPaid;
		let chargeAmount = amount || remainingBalance;


		console.log("[CREATE-PAYMENT-INTENT] orderId", orderId, "remainingBalance", remainingBalance, "chargeAmount", chargeAmount);

		// 2. Validations
		// i. Prevent charging if order is already paid
		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		// ii. Ensure positive amount (catch weird edge cases)
		if (chargeAmount <= 0) {
			return res
				.status(400)
				.json({ error: "Invalid payment amount calculated." });
		}

		if (chargeAmount > remainingBalance) {
			console.warn("[PAYMENT] Amount exceeds remaining balance");
			chargeAmount = remainingBalance; // set to remaining balance to prevent overcharging
		}

		// 3. Calculate & create charge using the shared logic (handles discount, tax, service fee)
		const sanitizedTip = tipAmount ? Math.floor(tipAmount) : 0; // amigos is sending decimal tips for whatever reason and i dont want to fix that logic right now

		let charge = await calculateCharges(order, sanitizedTip, chargeAmount);

		console.log("[CREATE-PAYMENT-INTENT] charge", charge);
		const chargeId = await createCharge(orderId, charge);
		charge.id = chargeId;

		// 4. Get Stripe account for the location
		const stripeAccountId = await getStripeAccountIdForLocation(
			order.location_id,
		);

		// 5. Create Stripe Payment Intent with charge ID in metadata
		const paymentIntent = await createPaymentIntent(
			charge.total,
			order.location_id,
			order.method_id,
			stripeAccountId,
			orderId,
			chargeId
		);

		res.json({
			clientSecret: paymentIntent.client_secret,
			id: paymentIntent.id,
			charges: charge, // Return full breakdown to client
			remainingBalance: Math.max(0, remainingBalance - chargeAmount),
		});
	} catch (error: any) {
		console.error("Payment intent error:", error.message);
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
