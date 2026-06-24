import express from "express";
import { supabase } from "../../lib/clients";
import { authContext } from "../middleware/auth";
import { z } from "zod";
import {
	getOrderCharges,
	getOrderRow,
} from "@zorgo/universal/utils/orderUtils";
import {
	getStripeAccountIdForLocation,
	updateOrderStatusRefund,
	getSettledCharges,
	getAmountAlreadyPaid,
} from "../../lib/utils";
import { refundChargeWithAmount } from "../../lib/refundOps";

const router = express.Router();

type authType = z.infer<typeof authContext>;

router.post("/", async (req: any, res: any) => {
	// Standard CORS headers
	res.setHeader("Access-Control-Allow-Origin", "*");
	res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
	res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

	try {
		let { orderId, chargeId, charge, amount, type } = req.body;

		const { locationIds, franchiseIds } = (req as any).auth as authType;

		const order = await getOrderRow(orderId, supabase);

		if (!order) {
			return res.status(404).json({ error: "Order not found" });
		}

		// Overcharge refund: refund (amount_paid - amount_due) across settled card charges
		if (type === "overcharge") {
			if (!locationIds.includes(order.location_id)) {
				return res.status(403).json({ error: "Unauthorized to refund this order" });
			}

			const charges = await getOrderCharges(orderId, supabase);
			const settledCharges = getSettledCharges({ charges } as any);
			const amountPaid = getAmountAlreadyPaid(settledCharges);
			const amountDue = Number(order.total ?? 0);

			if (amountPaid <= amountDue) {
				return res.status(400).json({ error: "Order is not overpaid." });
			}

			const refundAmount = amountPaid - amountDue;
			const stripeAccountId = await getStripeAccountIdForLocation(order.location_id);

			let remaining = refundAmount;
			const refundableCharges = settledCharges
				.filter((c) => c.payment_method !== "cash" && !!c.charge_id)
				.sort(
					(a, b) =>
						new Date(b.created_at ?? 0).getTime() -
						new Date(a.created_at ?? 0).getTime(),
				);

			for (const c of refundableCharges) {
				if (remaining <= 0) break;
				const available = Math.max(0, Number(c.total ?? 0) - Number(c.tip ?? 0));
				if (available <= 0 || !c.id || !c.charge_id) continue;
				const amountForCharge = Math.min(available, remaining);
				await refundChargeWithAmount(c, stripeAccountId, amountForCharge);
				remaining -= amountForCharge;
			}

			if (remaining > 0) {
				return res.status(500).json({ error: "Unable to refund the full overcharge amount." });
			}

			return res.status(200).json({
				success: true,
				message: `Refunded $${(refundAmount / 100).toFixed(2)} overcharge.`,
				refundedAmount: refundAmount,
			});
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
							return await refundChargeWithAmount(charge, stripeAccountId);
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
		} else if (orderId && (chargeId || charge)) {
			// single charge refund, optionally partial by amount

			// get stripe account for the location
			const stripeAccountId = await getStripeAccountIdForLocation(
				order.location_id,
			);

			const targetCharge =
				charge ??
				(await getOrderCharges(orderId, supabase)).find(
					(c: any) =>
						String(c.id) === String(chargeId) ||
						String(c.charge_id) === String(chargeId),
				);
			if (!targetCharge) {
				return res.status(404).json({ error: "Charge not found on this order" });
			}

			const result = await refundChargeWithAmount(
				targetCharge,
				stripeAccountId,
				typeof amount === "number" ? amount : undefined,
			);

			if (
				typeof amount === "number" &&
				amount < Math.max(0, Number(targetCharge.total ?? 0) - Number(targetCharge.tip ?? 0))
			) {
				await supabase
					.from("orders")
					.update({ order_status: 8 })
					.eq("order_id", orderId);
			} else {
				await updateOrderStatusRefund(orderId, targetCharge.id ?? chargeId);
			}

			return res.status(200).json({
				success: true,
				message: `Refunded $${(result.refundedAmount / 100).toFixed(2)} to the original card.`,
				refund: result.refund,
				refundedAmount: result.refundedAmount,
			});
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
