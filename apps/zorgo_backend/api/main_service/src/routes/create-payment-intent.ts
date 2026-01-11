import express from "express";
import { supabase } from "../../lib/clients";
import {
	createPaymentIntent,
	getStripeAccountIdForLocation,
	storeOrderInRedis,
	calculateOrderTotal,
	calculateCharges,
} from "../../lib/utils";
import { getPromoDiscount } from "@zorgo/universal";
import { Order } from "@zorgo/universal";

const router = express.Router();

// Health check for this specific route
router.get("/health", (req, res) => {
	res.json({
		status: "healthy",
		service: "create-payment-intent",
		timestamp: new Date().toISOString(),
	});
});
// Create payment intent endpoint
router.post("/", async (req: any, res: any) => {
	// Development CORS
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		// Logging
		console.log("Received request body:", req.body);

		const { order }: { order: Order } = req.body;

		if (!order) {
			res.status(400).json({ error: "Missing order in request body" });
			return;
		}

		if (!order.location_id) {
			res.status(400).json({ error: "Missing location_id in order" });
			return;
		}

		if (!order.items || order.items.length === 0) {
			res.status(400).json({ error: "Order must contain items" });
			return;
		}

		try {

			order.location_id = 15; //REMOVE THIS AND SWITCH TO BEFORE GETTING STRIPE ACCOUNT ID

			// 1. Calculate charges
			const charges = await calculateCharges(order);

			// 2. Store order in Redis and get key
			const redisKey = await storeOrderInRedis({...order, charges: charges});
			
			// 3. Get Stripe account ID for the location
			const stripeAccountId = await getStripeAccountIdForLocation(
				order.location_id
			);
			

			// 4. Create payment intent with Redis key in metadata
			const paymentIntent = await createPaymentIntent(
				charges[0].total!,
				redisKey,
				order.location_id,
				order.method_id,
				stripeAccountId,
			);

			res.json({
				clientSecret: paymentIntent.client_secret,
				amount: paymentIntent.amount,
				status: paymentIntent.status,
			});
		} catch (err: any) {
			console.error("Payment intent creation error:", err.message);
			res.status(500).json({ error: err.message });
		}
	} catch (error: any) {
		console.error("Payment intent creation error:", error);
		res.status(500).json({
			error: "Failed to create payment intent",
			details: error.message,
		});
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
