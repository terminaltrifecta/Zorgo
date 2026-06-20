import express from "express";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";

const router = express.Router();

const PosPaymentFailureSchema = z.object({
	message: z.string().min(1),
	code: z.string().nullable().optional(),
	declineCode: z.string().nullable().optional(),
	type: z.string().nullable().optional(),
	phase: z.enum([
		"create_payment_intent",
		"retrieve_payment_intent",
		"collect_payment_method",
		"confirm_payment_intent",
		"unexpected",
	]),
	orderId: z.number().int().positive().optional(),
	paymentIntentId: z.string().nullable().optional(),
	readerSerialNumber: z.string().nullable().optional(),
	amountCents: z.number().int().nullable().optional(),
	createdAt: z.string(),
	raw: z.record(z.string(), z.unknown()).nullable().optional(),
});

router.post("/", async (req: any, res) => {
	const parsed = PosPaymentFailureSchema.safeParse(req.body);
	if (!parsed.success) {
		res.status(400).json({
			error: "Invalid POS payment failure payload",
			details: parsed.error.flatten(),
		});
		return;
	}

	const payload = parsed.data;
	let customerId: string | undefined;
	let locationId: number | undefined;

	if (payload.orderId) {
		const { data: orderRow, error: orderError } = await supabase
			.from("orders")
			.select("customer_id, location_id")
			.eq("order_id", payload.orderId)
			.maybeSingle();

		if (orderError) {
			console.error("[POS_PAYMENT_FAILURE] Failed to load order context:", {
				orderId: payload.orderId,
				error: orderError.message,
			});
		} else {
			customerId =
				orderRow?.customer_id != null ? String(orderRow.customer_id) : undefined;
			locationId = orderRow?.location_id ?? undefined;
		}
	}

	console.error("[POS_PAYMENT_FAILURE]", {
		auth: (req as any).auth ?? null,
		...payload,
	});

	trackServerInteraction(
		supabase,
		"pos_payment_failed",
		"pos",
		payload,
		{
			customer_id: customerId,
			location_id: locationId,
		},
	);

	res.status(204).end();
});

export default router;
