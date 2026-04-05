import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	createCharge,
	createPaymentIntent,
	getAmountAlreadyPaid,
	getChargeAmount,
	getRemainingBalance,
	allocateChargeLegs,
	getSettledCharges,
	getStripeAccountIdForLocation,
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
	if (remainingBalance <= 0) return res.status(400).json({ error: "Order is already paid in full." });

	const sanitizedTip = tipAmount ? Math.floor(tipAmount) : 0;
	const chargeAmount = getChargeAmount(amount, remainingBalance);
	if (chargeAmount <= 0) return res.status(400).json({ error: "Invalid payment amount." });

	const { chargeSubtotal, chargeTax, chargeFee } = allocateChargeLegs(chargeAmount, order, settledCharges);
	const chargeTotal = chargeAmount + sanitizedTip;

	const chargeId = await createCharge(orderId, {
		total: chargeTotal,
		subtotal: chargeSubtotal,
		tax: chargeTax,
		tip: sanitizedTip,
		discount: order.discount ?? 0,
		service_fee: chargeFee,
	});

	const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);
	const paymentIntent = await createPaymentIntent(
		chargeTotal,
		order.location_id,
		order.method_id,
		stripeAccountId,
		orderId,
		chargeId
	);

	res.json({
		clientSecret: paymentIntent.client_secret,
		id: paymentIntent.id,
		charges: { id: chargeId, total: chargeTotal, subtotal: chargeSubtotal, tax: chargeTax, tip: sanitizedTip, service_fee: chargeFee, discount: order.discount ?? 0 },
		remainingBalance: remainingBalance - chargeAmount,
		isFullyPaid: (amountAlreadyPaid + chargeAmount) >= order.total!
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
