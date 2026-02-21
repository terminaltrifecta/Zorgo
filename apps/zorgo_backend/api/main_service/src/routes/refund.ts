import express from "express";
import { supabase } from "../../lib/clients";
import { authContext } from "../middleware/auth";
import { z } from "zod";
import {
	getOrderCharges,
	getOrderRow,
} from "@zorgo/universal/utils/orderUtils";
import { Stripe } from "stripe";
import {
	getStripeAccountIdForLocation,
	updateOrderPaymentStatus,
	updateOrderStatusRefund,
} from "../../lib/utils";

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

type authType = z.infer<typeof authContext>;

async function refundCharge(
	chargeId: string,
	accountId: string,
): Promise<Stripe.Refund> {
	// call refund endpoint for the charge
	const charge = await stripe.charges.retrieve(chargeId, {
		stripeAccount: accountId,
	});
	
	const paymentIntent = charge.payment_intent;

	if (!paymentIntent) {
		throw new Error("Payment intent not found");
	}
	try {
		const refund = await stripe.refunds.create(
			{
				charge: chargeId,
				// refund_application_fee: false,
			},
			{
				stripeAccount: accountId,
			},
		);
		return refund;
	} catch (error: any) {
		console.error("Refund error:", error.message);
		throw new Error(
			`Failed to refund charge: ${error.message}. Please contact support.`,
		);
	}
}

router.post("/", async (req: any, res: any) => {
	// Standard CORS headers
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		let { orderId, chargeId } = req.body;

		const { locationIds, franchiseIds } = (req as any).auth as authType;

		const order = await getOrderRow(orderId, supabase);

		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}

		// two flows, one for FULL order refund, one for specific (PARTIAL) charge refund
		if (orderId && !chargeId) {
			// check validity
			if (!locationIds.includes(order.location_id)) {
				return res
					.status(403)
					.json({ error: "Unauthorized to refund this order" });
			}

			// get order charges
			const charges = await getOrderCharges(orderId, supabase);

			// get stripe account for the location
			const stripeAccountId = await getStripeAccountIdForLocation(
				order.location_id,
			);

			// call refund endpoint for each charge
			try {
				const refunds = await Promise.all(
					charges.map(async (charge) => {
						return await refundCharge(charge.charge_id!, stripeAccountId);
					}),
				);
			} catch (error: any) {
				console.error("Refund error:", error.message);
				return res
					.status(500)
					.json({ error: error.message, message: "Please contact support." });
			}

			// updates the rows
			await updateOrderStatusRefund(orderId);

			return res.status(200).json({ message: "Order refunded successfully" });
		} else if (orderId && chargeId) {
			// PARTIAL charge refund

			// get stripe account for the location
			const stripeAccountId = await getStripeAccountIdForLocation(
				order.location_id,
			);

            // call refund endpoint for the charge
            await refundCharge(chargeId, stripeAccountId);

            await updateOrderStatusRefund(orderId, chargeId);
            
		} else {
			return res.status(400).json({ error: "Invalid request" });
		}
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
