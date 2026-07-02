import { Hono } from "hono";
import { z } from "zod";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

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

app.post("/", async (c) => {
	const parsed = PosPaymentFailureSchema.safeParse(await c.req.json());
	if (!parsed.success) {
		return c.json({ error: "Invalid POS payment failure payload", details: parsed.error.flatten() }, 400);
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
			log.error({ orderId: payload.orderId, err: orderError }, "[POS_PAYMENT_FAILURE] Failed to load order context");
		} else {
			customerId = orderRow?.customer_id != null ? String(orderRow.customer_id) : undefined;
			locationId = orderRow?.location_id ?? undefined;
		}
	}

	log.error({ auth: c.get("auth") ?? null, ...payload }, "[POS_PAYMENT_FAILURE]");

	trackServerInteraction(supabase, "pos_payment_failed", "pos", payload, {
		customer_id: customerId,
		location_id: locationId,
	});

	return c.body(null, 204);
});

export default app;
