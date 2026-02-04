import type { Job } from "pg-boss";
import type { IndividualMessageBlast } from "../types";
import { getBoss } from "../queue/boss";
import { QUEUE_INDIVIDUAL_SMS, SHORT_URL_TTL_DAYS } from "../config";
import { supabase } from "../../../lib/clients";
import { getPersonalizedContent, createShortUrl, buildSmsText } from "../utils";
import { incrementBlastStat } from "../../utils/messagingUtils";

/**
 * Individual SMS executor:
 * - re-check allow_marketing (STOP race)
 * - fetch personalized content (fail-soft)
 * - create shortened_url + sent_messages_log via RPC atomically
 * - in dry-run, do not send; log simulated status
 */
export function registerSmsExecutorWorker() {
	const boss = getBoss();

	boss.work<IndividualMessageBlast>(
		QUEUE_INDIVIDUAL_SMS,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				const payload = job.data as IndividualMessageBlast;
				await handleIndividualSms(payload, job.id);
			}
		},
	);
}

async function handleIndividualSms(
	payload: IndividualMessageBlast,
	jobId: string,
) {
	const { blastId, customerId, franchiseId, phoneNumber, promotionId, dryRun } =
		payload;

	// Idempotency for retries: if we already logged this job, no-op
	const idempotencyKey = `pgboss:${jobId}`;
	const { data: existingLog } = await supabase
		.from("sent_messages_log")
		.select("id,status")
		.eq("provider_message_id", idempotencyKey)
		.limit(1)
		.maybeSingle();

	if (existingLog) {
		return;
	}

	// Re-check opt-out state right before any side effects
	const { data: customerRow, error: customerErr } = await supabase
		.from("customers")
		.select("customer_id, allow_marketing")
		.eq("customer_id", customerId)
		.single();

	if (customerErr || !customerRow) {
		// Fail-soft: if we can't confirm customer, skip
		return;
	}
	if (customerRow.allow_marketing === false) {
		// opted out; nothing further
		return;
	}

	const content = await getPersonalizedContent({
		customerId,
		franchiseId,
		promotionId: promotionId ?? undefined,
		blastId,
	});

	const expiresAt = new Date(
		Date.now() + SHORT_URL_TTL_DAYS * 24 * 60 * 60 * 1000,
	);
	const sentAt = new Date();

	// Atomic: shortened_urls + sent_messages_log via Supabase RPC
	const created = await createShortUrl({
		blastId,
		customerId,
		franchiseId,
		phoneNumber,
		promotionId: promotionId ?? null,
		orderId:
			content.destination.kind === "order" ? content.destination.orderId : null,
		cartData:
			content.destination.kind === "cart"
				? (content.destination.cartData as any)
				: null,
		expiresAt,
		sentAt,
		dryRun,
		destination: content.destination,
	});

	const smsText = buildSmsText({
		baseText: content.text,
		shortUrl: created.shortUrl,
	});

	// Twilio send intentionally left blank; dry-run only
	// await sendSms(phoneNumber, smsText)
	void smsText;

	// Link this job attempt to the log for idempotency on retries
	await supabase
		.from("sent_messages_log")
		.update({ provider_message_id: idempotencyKey })
		.eq("id", created.sentMessageLogId);

	await incrementBlastStat(blastId, "sentCount", 1);

	// Best-effort: also store message text on the shortened_url metadata for debugging
	await supabase
		.from("shortened_urls")
		.update({
			metadata: {
				createdBy: "sms_worker",
				dryRun,
				destination: content.destination,
				sms_preview: smsText,
			},
		} as any)
		.eq("id", created.shortenedUrlId);
}
