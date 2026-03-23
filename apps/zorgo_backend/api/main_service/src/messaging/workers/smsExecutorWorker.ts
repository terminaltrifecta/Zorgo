import type { Job } from "pg-boss";
import type { IndividualMessageBlast } from "../types";
import { getBoss } from "../queue/boss";
import { QUEUE_INDIVIDUAL_SMS, SHORT_URL_TTL_DAYS, OPT_OUT_FOOTER } from "../config";
import { supabase } from "../../../lib/clients";
import { getPersonalizedContent, createShortUrl, buildSmsText } from "../utils";
import { getOrder } from "@zorgo/universal/utils/orderUtils";
import { OrderSchema } from "@zorgo/universal";
import { sendFranchiseSms } from "../../../lib/sms";
import { SendSmsOptions } from "../../../lib/sms";
/**
 * Individual SMS executor:
 * - re-check allow_marketing (STOP race)
 * - fetch personalized content (fail-soft)
 * - create shortened_url + sent_messages_log via RPC atomically
 * - in dry-run, do not send; log simulated status
 */
export async function registerSmsExecutorWorker() {
	const boss = await getBoss();
	await boss.work<IndividualMessageBlast>(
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
	console.log("idempotency key:", idempotencyKey)
	const { data: existingLog } = await supabase
		.from("sent_messages_log")
		.select("id,status")
		.eq("provider_message_id", idempotencyKey)
		.limit(1)
		.maybeSingle();

	if (existingLog) {
		console.log("there is an existing log: ", JSON.stringify(existingLog))
		return;
	}

	console.log("about to check if there are opted out customers")
	// Re-check opt-out state right before any side effects
	const { data: customerRow, error: customerErr } = await supabase
		.from("customers")
		.select("customer_id, allow_marketing")
		.eq("customer_id", customerId)
		.single();

	if (customerErr || !customerRow) {
		// Fail-soft: if we can't confirm customer, skip
		console.log("customer error or no customer rows: ", JSON.stringify(customerRow))
		return;
	}
	if (customerRow.allow_marketing === false) {
		// opted out; nothing further
		console.log("customer opted out: ", JSON.stringify(customerRow))
		return;
	}

	const content = await getPersonalizedContent({
		customerId,
		franchiseId,
		promotionId: promotionId ?? undefined,
		blastId,
	});

	console.log(content)

	const expiresAt = new Date(
		Date.now() + SHORT_URL_TTL_DAYS * 24 * 60 * 60 * 1000,
	);
	const sentAt = new Date();

	// Resolve the raw cart/order data, then run it through JSON round-trip
	// once so Dates become ISO strings and the result is a clean jsonb value.
	let rawCartData;

	if (content.destination.kind === "order") {
		rawCartData = await getOrder(content.destination.orderId, supabase);
	} else if (content.destination.kind === "cart") {
		rawCartData = content.destination.cartData;
	}

	// Validate cart data (log-only – never block sending over schema mismatches)
	const cartParseResult = OrderSchema.safeParse(rawCartData);
	if (!cartParseResult.success) {
		console.warn(
			"[smsExecutorWorker] OrderSchema validation warnings (non-blocking):",
			JSON.stringify(cartParseResult.error.issues),
		);
	}

	// Use parsed order for short URL cart_data so the link prepopulates correctly
	const serializedCartData =
		cartParseResult.success && cartParseResult.data
			? JSON.parse(JSON.stringify(cartParseResult.data))
			: null;

	// Atomic: shortened_urls + sent_messages_log via Supabase RPC
	const created = await createShortUrl({
		blastId,
		customerId,
		franchiseId,
		phoneNumber,
		promotionId: promotionId ?? null,
		orderId:
			content.destination.kind === "order" ? content.destination.orderId : null,
		cartData: serializedCartData,
		expiresAt,
		sentAt,
		dryRun,
		destination: content.destination,
	});

	const smsText = buildSmsText({
		baseText: content.text,
		shortUrl: created.shortUrl,
	});

	// Check whether this customer has already received an opt-out notice from this franchise
	const { data: complianceRecord } = await supabase
		.from("personal_marketer_compliance_tracking")
		.select("id")
		.eq("franchise_id", franchiseId)
		.eq("customer_id", customerId)
		.maybeSingle();

	const needsComplianceNotice = !complianceRecord;
	const finalSmsText = needsComplianceNotice
		? `${smsText}${OPT_OUT_FOOTER}`
		: smsText;

	// Log what WOULD be sent (always, for debugging)
	console.log("\n" + "=".repeat(60));
	console.log(`[SMS ${dryRun ? "DRY-RUN" : "LIVE"}] Message ready to send:`);
	console.log(`  To: ${phoneNumber}`);
	console.log(`  Customer ID: ${customerId}`);
	console.log(`  Message: "${finalSmsText}"`);
	console.log(`  Short URL: ${created.shortUrl}`);
	console.log(`  Destination: ${JSON.stringify(content.destination)}`);
	console.log(`  Compliance footer: ${needsComplianceNotice}`);
	console.log("=".repeat(60) + "\n");

	if (!dryRun) {
		const args: SendSmsOptions = {
			franchiseId: payload.franchiseId,
			to: phoneNumber,
			body: finalSmsText,
			force: needsComplianceNotice,
		}

		console.log("[smsExecutorWorker.handleIndividualSMS]: about to call aiden's send sms function with this object: ", JSON.stringify(args))
		const result = await sendFranchiseSms(args)
		console.log("[smsExecutorWorker.handleIndividualSMS] result of calling his function: ", result)

		if (needsComplianceNotice && result.success) {
			await supabase
				.from("personal_marketer_compliance_tracking")
				.insert({ franchise_id: franchiseId, customer_id: customerId })
				.select()
				.maybeSingle();
		}
	}

	// Link this job attempt to the log for idempotency on retries
	await supabase
		.from("sent_messages_log")
		.update({ provider_message_id: idempotencyKey, message: finalSmsText })
		.eq("id", created.sentMessageLogId);
}
