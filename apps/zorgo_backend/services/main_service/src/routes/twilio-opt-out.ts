import { Hono } from "hono";
import {
	cancelQueuedMessages,
	getFranchiseIdsForTwilioPhoneNumber,
	unsubscribeCustomerFromSms,
} from "@zorgo/backend/messaging";
import { setSmsConsent } from "@zorgo/universal";
import { supabase } from "../../lib/clients";
import { log } from "../server";
import type { AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

function isStopMessage(body: string | undefined): boolean {
	const msg = (body ?? "").trim().toUpperCase();
	return ["STOP", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"].includes(msg);
}

// Staff consent is one record per user, not per franchise, so there is no franchise loop
// here — STOP from a staff number silences catering alerts from every franchise at once.
// Never throws: Twilio retries a non-2xx, and a failed staff lookup must not cost the
// customer unsubscribe below.
async function unsubscribeStaffFromSms(from: string): Promise<void> {
	try {
		const { data, error } = await supabase.rpc("get_user_ids_by_phone", {
			user_phone: from,
		});
		if (error) throw error;

		for (const { id } of (data ?? []) as { id: string }[])
			await setSmsConsent({
				userId: id,
				status: "unsubscribed",
				source: "twilio_stop",
				supabase,
			});
	} catch (err) {
		log.error({ err }, "[TWILIO][OPTOUT] Staff unsubscribe error");
	}
}

// Twilio posts URL-encoded bodies; Hono's parseBody() handles this natively
app.post("/", async (c) => {
	const body = await c.req.parseBody();
	const from = String(body["From"] ?? "");
	const smsBody = String(body["Body"] ?? "");
	const to = String(body["To"] ?? "");

	if (!from) return c.text("Missing From", 400);
	if (!isStopMessage(smsBody)) return c.text("Ignored", 200);

	// One number can be both a diner and a staff account, so these are two independent
	// unsubscribes rather than a lookup chain — a match on either must not skip the other.
	await unsubscribeStaffFromSms(from);

	const { data: customer, error } = await supabase
		.from("customers")
		.select("customer_id")
		.eq("phone_number", from.replace(/^\+/, ""))
		.maybeSingle();

	if (error) {
		log.error({ err: error }, "[TWILIO][OPTOUT] Customer lookup error");
		return c.text("OK", 200);
	}

	if (!customer?.customer_id) return c.text("OK", 200);

	const franchiseIdsFromNumber = to
		? await getFranchiseIdsForTwilioPhoneNumber({ toPhoneNumber: to, supabaseClient: supabase })
		: [];

	let franchiseIds = franchiseIdsFromNumber;
	if (franchiseIds.length === 0) {
		const { data: existingConsents, error: consentLookupError } = await supabase
			.from("marketing_consent")
			.select("franchise_id")
			.eq("customer_id", customer.customer_id)
			.eq("channel", "sms");

		if (consentLookupError) {
			log.error({ err: consentLookupError }, "[TWILIO][OPTOUT] Consent lookup error");
			return c.text("OK", 200);
		}

		franchiseIds = [...new Set((existingConsents ?? []).map((row) => Number(row.franchise_id)))];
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
	return c.text(`OK (${cancelled} jobs cancelled)`, 200);
});

export default app;
