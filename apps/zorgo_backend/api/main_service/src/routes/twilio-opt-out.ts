import express from "express";
import { supabase } from "../../lib/clients";
import { cancelQueuedMessages } from "../messaging/queue/boss";

const router = express.Router();

function isStopMessage(body: string | undefined): boolean {
	const msg = (body ?? "").trim().toUpperCase();
	return ["STOP", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"].includes(msg);
}

/**
 * Twilio STOP webhook handler.
 * Twilio sends form-encoded fields: From, Body (e.g. STOP).
 */
router.post("/", async (req, res) => {
	try {
		const from = String(req.body?.From ?? "");
		const body = String(req.body?.Body ?? "");

		if (!from) {
			res.status(400).send("Missing From");
			return;
		}

		if (!isStopMessage(body)) {
			res.status(200).send("Ignored");
			return;
		}

		const { data: customer, error } = await supabase
			.from("customers")
			.select("customer_id, allow_marketing")
			.eq("phone_number", from.replace(/^\+/, ""))
			.maybeSingle();

		if (error) {
			console.error("[TWILIO][OPTOUT] Customer lookup error:", error);
			res.status(200).send("OK");
			return;
		}

		if (!customer?.customer_id) {
			res.status(200).send("OK");
			return;
		}

		await supabase
			.from("customers")
			.update({ allow_marketing: false })
			.eq("customer_id", customer.customer_id);

		const cancelled = await cancelQueuedMessages(customer.customer_id);

		res.status(200).send(`OK (${cancelled} jobs cancelled)`);
	} catch (err: any) {
		console.error("[TWILIO][OPTOUT] Handler error:", err);
		res.status(200).send("OK");
	}
});

export default router;
