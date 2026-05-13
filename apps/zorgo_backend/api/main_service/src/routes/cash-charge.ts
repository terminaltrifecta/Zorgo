import express from "express";
import { supabase } from "../../lib/clients";
import { getOrder } from "@zorgo/universal";
import { allocateChargeLegs, trackOrderCompleted, getChargeAmount, getRemainingBalance, getAmountAlreadyPaid, getSettledCharges, updateOrderStatus } from "../../lib/utils";
import { deductInventoryForCompletedOrder } from "../inventory/deduction";

const router = express.Router();

// cash-charge.ts
router.post("/", async (req, res) => {
	const { orderId, amount, tipAmount = 0, sessionId } = req.body;
	if (!orderId) return res.status(400).json({ error: "Missing orderId" });

	const order = await getOrder(orderId, supabase);
	if (!order) return res.status(404).json({ error: "Order not found" });

	const settledCharges = getSettledCharges(order);
	const amountAlreadyPaid = getAmountAlreadyPaid(settledCharges);
	const remainingBalance = getRemainingBalance(order, amountAlreadyPaid);
	if (remainingBalance <= 0) return res.status(400).json({ error: "Order is already paid in full." });

	const chargeAmount = getChargeAmount(amount, remainingBalance);
	if (chargeAmount <= 0) return res.status(400).json({ error: "Invalid payment amount." });

	const { chargeSubtotal, chargeTax, chargeFee } = allocateChargeLegs(chargeAmount, order, settledCharges);
	const chargeTotal = chargeAmount + tipAmount;

	const { data: chargeData, error: chargeError } = await supabase
		.from("charges")
		.insert([{
			order_id: orderId,
			total: chargeTotal,
			subtotal: chargeSubtotal,
			tax: chargeTax,
			tip: tipAmount,
			discount: 0,
			service_fee: chargeFee,
			charge_id: `cash_${orderId}_${Date.now()}`,
			charge_status: 1,
			payment_method: "cash",
			...(sessionId ? { drawer_session_id: sessionId } : {}),
		}])
		.select("id")
		.single();
	if (chargeError) throw chargeError;

	const newAmountPaid = amountAlreadyPaid + chargeAmount;
	const isFullyPaid = newAmountPaid >= order.total!;

	await updateOrderStatus(supabase, orderId, isFullyPaid);
	if (isFullyPaid) {
		await trackOrderCompleted(supabase, orderId, "cash");
		deductInventoryForCompletedOrder(orderId).catch((err) =>
			console.error(`[INVENTORY] Deduction failed for order ${orderId}:`, err),
		);
	}

	res.json({
		success: true,
		charge: chargeData,
		amount: chargeTotal,
		remainingBalance: order.total! - newAmountPaid,
		isFullyPaid,
	});
});

router.options("/", (req, res) => {
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
	res.status(200).end();
});

export default router;
