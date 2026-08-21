import { Hono } from "hono";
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
import { fetchOrder } from "@zorgo/backend/orders/fetch";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

app.post("/", async (c) => {
	const { orderId, amount, tipAmount } = await c.req.json();
	if (!orderId) return c.json({ error: "Missing orderId" }, 400);

	const order = await fetchOrder(orderId);
	if (!order) return c.json({ error: "Order not found" }, 404);

	const settledCharges = getSettledCharges(order);
	const amountAlreadyPaid = getAmountAlreadyPaid(settledCharges);
	const remainingBalance = getRemainingBalance(order, amountAlreadyPaid);
	if (remainingBalance <= 0) return c.json({ error: "Order is already paid in full." }, 400);

	const sanitizedTip = tipAmount ? Math.floor(tipAmount) : 0;
	const chargeAmount = getChargeAmount(amount, remainingBalance);
	if (chargeAmount <= 0) return c.json({ error: "Invalid payment amount." }, 400);

	const { chargeSubtotal, chargeTax, chargeFee } = allocateChargeLegs(chargeAmount, order, settledCharges);
	const chargeTotal = chargeAmount + sanitizedTip;
	// TEMPORARY, dev only: locations.stripe_account_id holds live-mode accounts, and a live
	// account has no test-mode connection — so charges made with the test key never produce a
	// charge.succeeded the test webhook can receive, and order.completed never fires. Pin a
	// test-connected account so the receipt path is exercisable locally. Remove when done.
	const stripeAccountId =
		process.env.NODE_ENV === "development"
			? "acct_1QsWjfFNnWO2txyN"
			: await getStripeAccountIdForLocation(order.location_id);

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
			discount: order.discount ?? 0,
		},
		remainingBalance: remainingBalance - chargeAmount,
		isFullyPaid: order.is_catering
			? false
			: amountAlreadyPaid + chargeAmount >= order.total!,
	});
});

export default app;
