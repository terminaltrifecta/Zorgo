import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	createCharge,
	createPaymentIntent,
	createSetupIntentForCatering,
	getAmountAlreadyPaid,
	getChargeAmount,
	getRemainingBalance,
	allocateChargeLegs,
	getSettledCharges,
	getStripeAccountIdForLocation,
	updateCharge,
} from "../../lib/utils";
import { getOrder } from "@zorgo/universal";

const router = express.Router();

// create-payment-intent.ts
router.post("/", async (req, res) => {
	const { orderId, amount, tipAmount } = req.body;
	if (!orderId) return res.status(400).json({ error: "Missing orderId" });

	const order = await getOrder(orderId, supabase);
	if (!order) return res.status(404).json({ error: "Order not found" });

	const settledCharges = getSettledCharges(order);
	const amountAlreadyPaid = getAmountAlreadyPaid(settledCharges);
	const remainingBalance = getRemainingBalance(order, amountAlreadyPaid);
	if (remainingBalance <= 0)
		return res.status(400).json({ error: "Order is already paid in full." });

	const sanitizedTip = tipAmount ? Math.floor(tipAmount) : 0;
	const chargeAmount = getChargeAmount(amount, remainingBalance);
	if (chargeAmount <= 0)
		return res.status(400).json({ error: "Invalid payment amount." });

	const { chargeSubtotal, chargeTax, chargeFee } = allocateChargeLegs(
		chargeAmount,
		order,
		settledCharges,
	);
	const chargeTotal = chargeAmount + sanitizedTip;
	const stripeAccountId = await getStripeAccountIdForLocation(
		order.location_id,
	);

	const chargeId = await createCharge(orderId, {
		total: chargeTotal,
		subtotal: chargeSubtotal,
		tax: chargeTax,
		tip: sanitizedTip,
		discount: order.discount ?? 0,
		service_fee: chargeFee,
	});

	let clientSecret: string;
	let intentId: string;
	let type: string;

	if (order.is_catering) {
		const { setupIntent, stripeCustomerId } =
			await createSetupIntentForCatering(stripeAccountId, orderId, chargeId);

		await updateCharge(chargeId, { stripe_customer_id: stripeCustomerId });

		if (!setupIntent.client_secret) {
			throw new Error(
				"Failed to create setup intent (could not grab client secret)",
			);
		}

		clientSecret = setupIntent.client_secret;
		intentId = setupIntent.id;
		type = "setup_intent";
	} else {
		const paymentIntent = await createPaymentIntent(
			chargeTotal,
			order.location_id,
			order.method_id,
			stripeAccountId,
			orderId,
			chargeId,
		);

		if (!paymentIntent.client_secret) {
			throw new Error("Failed to create payment intent (could not grab ID)");
		}

		clientSecret = paymentIntent.client_secret;
		intentId = paymentIntent.id;
		type = "payment_intent";
	}

	return res.json({
		clientSecret,
		id: intentId,
		type,
		charges: {
			id: chargeId,
			total: chargeTotal,
			subtotal: chargeSubtotal,
			tax: chargeTax,
			tip: sanitizedTip,
			service_fee: chargeFee,
			discount: order.discount ?? 0,
		},
		remainingBalance: remainingBalance - chargeAmount,
		isFullyPaid: order.is_catering
			? false
			: amountAlreadyPaid + chargeAmount >= order.total!,
	});
});

// OPTIONS handler
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
