import express from "express";
import Stripe from "stripe";
import { supabase } from "../../lib/clients";
import {
	createPaymentIntent,
	getStripeAccountIdForLocation,
} from "../../lib/utils";
import { getOrderCharges } from "@zorgo/universal";
import { getOrderRow } from "@zorgo/universal/utils/orderUtils";

const router = express.Router();
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

router.post("/", async (req: any, res: any) => {
	// Standard CORS headers
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount } = req.body;

		if (!orderId) {
			return res.status(400).json({ error: "Missing orderId" });
		}

		// 1. Get the Order & relevant info from Supabase

		const charges = await getOrderCharges(orderId, supabase);
		const orderRow = await getOrderRow(orderId, supabase);

		const amountPaid = charges.reduce(
			(sum, charge) => sum + (charge.subtotal || 0),
			0
		);

		const remainingBalance = (orderRow.subtotal || 0) - amountPaid;

		// 3. Determine how much to charge
		const chargeAmount = amount || remainingBalance;

		// 4. Validations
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

		// iii. Prevent Overpayment (Only checks the Bill portion, ignores Tip)
		// We use a strict check here to prevent paying more than owed
		if (chargeAmount > remainingBalance) {
			return res.status(400).json({
				error: "Amount exceeds remaining balance",
				remainingBalance: remainingBalance,
			});
		}

		// 5. Create Stripe Payment Intent
		const stripeAccountId = await getStripeAccountIdForLocation(
			orderRow.location_id
		);

		const paymentIntent = await createPaymentIntent(
			chargeAmount,
			orderRow.location_id,
			orderRow.method_id,
			stripeAccountId,
			orderId,
			tipAmount || 0
		);

		res.json({
			clientSecret: paymentIntent.client_secret,
			id: paymentIntent.id,
			amount: chargeAmount + tipAmount, // Useful to return this so the UI knows what it defaulted to
			remainingBalance: remainingBalance,
		});
	} catch (error: any) {
		console.error("Payment intent error:", error.message);
		res.status(500).json({ error: error.message });
	}
});

function calculateApplicationFee(amount: number): number {
	return Math.floor(amount * 0.01);
}

// OPTIONS handler
router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
