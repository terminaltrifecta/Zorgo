import express from "express";
import {
	cancelQueuedMessages,
	getFranchiseIdsForTwilioPhoneNumber,
	unsubscribeCustomerFromSms,
} from "@zorgo/backend/messaging";
import { supabase } from "../../lib/clients";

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
		const to = String(req.body?.To ?? "");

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
			.select("customer_id")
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

		const franchiseIdsFromNumber = to
			? await getFranchiseIdsForTwilioPhoneNumber({
					toPhoneNumber: to,
					supabaseClient: supabase,
				})
			: [];

		let franchiseIds = franchiseIdsFromNumber;
		if (franchiseIds.length === 0) {
			const { data: existingConsents, error: consentLookupError } = await supabase
				.from("marketing_consent")
				.select("franchise_id")
				.eq("customer_id", customer.customer_id)
				.eq("channel", "sms");

			if (consentLookupError) {
				console.error(
					"[TWILIO][OPTOUT] Consent lookup error:",
					consentLookupError,
				);
				res.status(200).send("OK");
				return;
			}

			franchiseIds = [
				...new Set(
					(existingConsents ?? []).map((row) => Number(row.franchise_id)),
				),
			];
		}

		for (const franchiseId of franchiseIds) {
			await unsubscribeCustomerFromSms({
				franchiseId,
				customerId: customer.customer_id,
				consentSource: "twilio_stop",
				supabaseClient: supabase,
			});
		}

		const cancelled = await cancelQueuedMessages(customer.customer_id);

		res.status(200).send(`OK (${cancelled} jobs cancelled)`);
	} catch (err: any) {
		console.error("[TWILIO][OPTOUT] Handler error:", err);
		res.status(200).send("OK");
	}
});

export default router;
