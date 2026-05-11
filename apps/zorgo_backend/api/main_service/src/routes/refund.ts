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

function applyRefundToChargeRecord(charge: any, refundAmount: number) {
	let remaining = refundAmount;
	let serviceFee = Number(charge.service_fee ?? 0);
	let tax = Number(charge.tax ?? 0);
	let subtotal = Number(charge.subtotal ?? 0);

	const feeRefund = Math.min(serviceFee, remaining);
	serviceFee -= feeRefund;
	remaining -= feeRefund;

	const taxRefund = Math.min(tax, remaining);
	tax -= taxRefund;
	remaining -= taxRefund;

	const subtotalRefund = Math.min(subtotal, remaining);
	subtotal -= subtotalRefund;

	return {
		service_fee: serviceFee,
		tax,
		subtotal,
		total: Math.max(0, Number(charge.total ?? 0) - refundAmount),
		refund_amount: Number(charge.refund_amount ?? 0) + refundAmount,
		charge_status:
			Math.max(
				0,
				Number(charge.total ?? 0) - Number(charge.tip ?? 0) - refundAmount,
			) <= 0
				? 3
				: 1,
	};
}

export async function refundChargeWithAmount(
	charge: {
		id?: number;
		charge_id?: string;
		order_id?: number;
		total?: number;
		tip?: number;
		subtotal?: number;
		tax?: number;
		service_fee?: number;
		refund_amount?: number;
		payment_method?: string | null;
	},
	accountId: string,
	amount?: number,
): Promise<{
	success: true;
	refund: Stripe.Refund;
	refundedAmount: number;
	dbChargeStatus: number;
}> {
	if (!charge.charge_id) {
		throw new Error("Charge is missing its processor charge ID.");
	}
	if (charge.payment_method === "cash") {
		throw new Error("Cash charges must be refunded from the drawer, not Stripe.");
	}

	const maxRefundable = Math.max(
		0,
		Number(charge.total ?? 0) - Number(charge.tip ?? 0),
	);
	const refundAmount =
		amount == null ? maxRefundable : Math.min(Math.max(0, amount), maxRefundable);

	if (refundAmount <= 0) {
		throw new Error("No refundable amount remains on this charge.");
	}

	try {
		const refund = await stripe.refunds.create(
			{
				charge: charge.charge_id,
				amount: refundAmount,
			},
			{
				stripeAccount: accountId,
			},
		);

		if (charge.id) {
			const nextValues = applyRefundToChargeRecord(charge, refundAmount);
			const { error } = await supabase
				.from("charges")
				.update({
					...nextValues,
					refund_id: refund.id,
					refunded_at: new Date().toISOString(),
				})
				.eq("id", charge.id);
			if (error) throw error;
		}

		return {
			success: true,
			refund,
			refundedAmount: refundAmount,
			dbChargeStatus:
				Math.max(
					0,
					Number(charge.total ?? 0) - Number(charge.tip ?? 0) - refundAmount,
				) <= 0
					? 3
					: 1,
		};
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
		let { orderId, chargeId, charge, amount } = req.body;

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
