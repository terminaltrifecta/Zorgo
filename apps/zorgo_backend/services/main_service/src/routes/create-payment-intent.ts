import { Hono } from "hono";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	createCharge,
	createPaymentIntent,
	createSetupIntentForCatering,
	getChargeAmount,
	allocateChargeLegs,
	getRemainingBalance,
	getStripeAccountIdForLocation,
	updateCharge,
} from "../../lib/utils";
import {
	getAmountAlreadyPaid,
	getSuccessfulCharges,
} from "@zorgo/universal/utils/priceUtils";
import { fetchOrder } from "../../lib/orders";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const { orderId, amount, tipAmount } = await c.req.json();
	if (!orderId) return c.json({ error: "Missing orderId" }, 400);

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const settledCharges = getSuccessfulCharges(order.charges ?? []);
	const amountAlreadyPaid = getAmountAlreadyPaid(order.charges ?? []);
	const remainingBalance = getRemainingBalance(order);
	if (remainingBalance <= 0) return c.json({ error: "Order is already paid in full." }, 400);

	const sanitizedTip = tipAmount ? Math.floor(tipAmount) : 0;
	const chargeAmount = getChargeAmount(amount, remainingBalance);
	if (chargeAmount <= 0) return c.json({ error: "Invalid payment amount." }, 400);

	const { chargeSubtotal, chargeTax, chargeFee, chargeDeliveryFee } = allocateChargeLegs(chargeAmount, order, settledCharges);
	const chargeTotal = chargeAmount + sanitizedTip;
	const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);

	const chargeId = await createCharge(orderId, {
		total: chargeTotal,
		subtotal: chargeSubtotal,
		tax: chargeTax,
		tip: sanitizedTip,
		discount: order.discount ?? 0,
		service_fee: chargeFee,
		delivery_fee: chargeDeliveryFee || undefined,
	});

	let clientSecret: string;
	let intentId: string;
	let type: string;

	if (order.is_catering) {
		const { setupIntent, stripeCustomerId } = await createSetupIntentForCatering(
			stripeAccountId,
			orderId,
			chargeId,
		);
		await updateCharge(chargeId, { stripe_customer_id: stripeCustomerId });
		if (!setupIntent.client_secret) throw new Error("Failed to create setup intent");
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
		if (!paymentIntent.client_secret) throw new Error("Failed to create payment intent");
		clientSecret = paymentIntent.client_secret;
		intentId = paymentIntent.id;
		type = "payment_intent";
	}

	return c.json({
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
			delivery_fee: chargeDeliveryFee,
			discount: order.discount ?? 0,
		},
		orderTotal: Number(order.total ?? 0),
		amountAlreadyPaid,
		remainingBalance: remainingBalance - chargeAmount,
		isFullyPaid: order.is_catering
			? false
			: amountAlreadyPaid + chargeAmount >= order.total!,
	});
});

export default app;
