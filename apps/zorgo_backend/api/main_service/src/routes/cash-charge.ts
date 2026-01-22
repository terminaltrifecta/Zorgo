/**
 * Cash Charge endpoint for POS cash payments
 * Records a cash payment against an order without Stripe involvement
 * Uses calculateCharges for consistent tax/discount handling
 */

import express from "express";
import { supabase } from "../../lib/clients";
import { calculateApplicationFee, calculateCharges, updateOrderPaymentStatus } from "../../lib/utils";
import { getOrder, getOrderCharges } from "@zorgo/universal";

const router = express.Router();

router.post("/", async (req: any, res: any) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		const { orderId, amount, tipAmount = 0 } = req.body;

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

		const orderSubtotal = order.subtotal || 0;
		const remainingBalance = orderSubtotal - amountPaid;

		// 3. Determine charge amount (use provided amount or remaining balance)
		const subtotal = amount || remainingBalance;

		// 4. Validations
		if (remainingBalance <= 0) {
			return res.status(400).json({ error: "Order is already paid in full." });
		}

		if (subtotal <= 0) {
			return res.status(400).json({ error: "Invalid payment amount." });
		}

		if (subtotal > remainingBalance) {
			return res.status(400).json({
				error: "Amount exceeds remaining balance",
				remainingBalance,
			});
		}

		// 5. Calculate charges using shared logic (handles discount, tax)
		const charge = await calculateCharges(order, tipAmount, subtotal);

		// 6. Insert cash charge into database (no pending state for cash, immediate completion)
		const { data: chargeData, error: chargeError } = await supabase
			.from("charges")
			.insert([{
				...charge,
				order_id: orderId,
				charge_id: undefined, // Generate unique cash charge ID
				status: 2 // TODO: make a table for this in the database to separate "pending", "completed", "refunded", etc
			}])
			.select("id")
			.single();

		if (chargeError) {
			console.error("[CASH-CHARGE] Failed to insert charge:", chargeError);
			throw new Error("Failed to create charge record");
		}

		console.log(`[CASH-CHARGE] Created cash charge ${chargeData.id} for order ${orderId}`);
		
		// Calculate new remaining balance
		const newRemainingBalance = remainingBalance - subtotal;
		const isFullyPaid = newRemainingBalance <= 0;

		// 7. Update order payment status
		await updateOrderPaymentStatus(orderId, isFullyPaid);

		res.json({
			success: true,
			chargeId: chargeData.id,
			charge,
			remainingBalance: newRemainingBalance,
			isFullyPaid: isFullyPaid,
		});
	} catch (error: any) {
		console.error("[CASH-CHARGE] Error:", error.message);
		res.status(500).json({ error: error.message });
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
