import type { Job } from "pg-boss";
import type { IndividualMessageBlast } from "../../../main_service/src/messaging/types";
import { getBoss, MessagingQueues as Queues } from "@zorgo/backend";
import { SHORT_URL_TTL_DAYS, OPT_OUT_FOOTER } from "../../../main_service/src/messaging/config";
import { getPersonalizedContent, type PersonalizedContent } from "../../../main_service/src/messaging/services/personalization";
import { createShortUrl, buildSmsText } from "../../../main_service/src/messaging/services/shortUrl";
import { getOrder } from "@zorgo/universal/utils/orderUtils";
import { OrderSchema } from "@zorgo/universal";
import { supabase } from "../../../main_service/lib/clients";
import { sendFranchiseSms, type SendSmsOptions } from "../../../main_service/lib/sms";

export async function registerSmsExecutorWorker() {
	const boss = await getBoss();
	await boss.work<IndividualMessageBlast>(
		Queues.INDIVIDUAL_SMS,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleIndividualSms(job.data as IndividualMessageBlast, job.id);
			}
		},
	);
}

async function handleIndividualSms(
	payload: IndividualMessageBlast,
	jobId: string,
) {
	const idempotencyKey = `pgboss:${jobId}`;

	if (await isAlreadyProcessed(idempotencyKey)) return;
	if (await isOptedOut(payload.customerId)) return;

	const content = await resolveContent(payload);
	const shortUrlResult = await createAndLogShortUrl(payload, content);
	const needsComplianceNotice = await checkNeedsComplianceNotice(payload);
	const finalText = assembleSmsText(content, shortUrlResult.shortUrl, needsComplianceNotice);

	if (!payload.dryRun) {
		await sendAndTrackCompliance(payload, finalText, needsComplianceNotice);
	}

	await markProcessed(shortUrlResult.sentMessageLogId, idempotencyKey, finalText);
}

async function isAlreadyProcessed(idempotencyKey: string): Promise<boolean> {
	const { data: existingLog } = await supabase
		.from("sent_messages_log")
		.select("id,status")
		.eq("provider_message_id", idempotencyKey)
		.limit(1)
		.maybeSingle();

	return !!existingLog;
}

async function isOptedOut(customerId: number): Promise<boolean> {
	const { data: customerRow, error: customerErr } = await supabase
		.from("customers")
		.select("customer_id, allow_marketing")
		.eq("customer_id", customerId)
		.single();

	if (customerErr || !customerRow) return true;
	return customerRow.allow_marketing === false;
}

async function resolveContent(
	payload: IndividualMessageBlast,
): Promise<PersonalizedContent> {
	return getPersonalizedContent({
		customerId: payload.customerId,
		franchiseId: payload.franchiseId,
		promotionId: payload.promotionId ?? undefined,
		blastId: payload.blastId,
	});
}

async function createAndLogShortUrl(
	payload: IndividualMessageBlast,
	content: PersonalizedContent,
) {
	const expiresAt = new Date(
		Date.now() + SHORT_URL_TTL_DAYS * 24 * 60 * 60 * 1000,
	);
	const sentAt = new Date();

	let rawCartData;
	if (content.destination.kind === "order") {
		rawCartData = await getOrder(content.destination.orderId, supabase);
	} else if (content.destination.kind === "cart") {
		rawCartData = content.destination.cartData;
	}

	const cartParseResult = OrderSchema.safeParse(rawCartData);
	if (!cartParseResult.success) {
		console.warn(
			"[SMS_EXECUTOR] OrderSchema validation warnings (non-blocking):",
			JSON.stringify(cartParseResult.error.issues),
		);
	}

	const serializedCartData =
		cartParseResult.success && cartParseResult.data
			? JSON.parse(JSON.stringify(cartParseResult.data))
			: null;

	return createShortUrl({
		blastId: payload.blastId,
		customerId: payload.customerId,
		franchiseId: payload.franchiseId,
		phoneNumber: payload.phoneNumber,
		promotionId: payload.promotionId ?? null,
		orderId:
			content.destination.kind === "order"
				? content.destination.orderId
				: null,
		cartData: serializedCartData,
		expiresAt,
		sentAt,
		dryRun: payload.dryRun,
		destination: content.destination,
	});
}

async function checkNeedsComplianceNotice(
	payload: IndividualMessageBlast,
): Promise<boolean> {
	const { data: complianceRecord } = await supabase
		.from("personal_marketer_compliance_tracking")
		.select("id")
		.eq("franchise_id", payload.franchiseId)
		.eq("customer_id", payload.customerId)
		.maybeSingle();

	return !complianceRecord;
}

function assembleSmsText(
	content: PersonalizedContent,
	shortUrl: string,
	needsComplianceNotice: boolean,
): string {
	const smsText = buildSmsText({
		baseText: content.text,
		shortUrl,
	});

	return needsComplianceNotice ? `${smsText}${OPT_OUT_FOOTER}` : smsText;
}

async function sendAndTrackCompliance(
	payload: IndividualMessageBlast,
	finalText: string,
	needsComplianceNotice: boolean,
): Promise<void> {
	const args: SendSmsOptions = {
		franchiseId: payload.franchiseId,
		to: payload.phoneNumber,
		body: finalText,
		force: needsComplianceNotice,
	};

	const result = await sendFranchiseSms(args);

	if (needsComplianceNotice && result.success) {
		await supabase
			.from("personal_marketer_compliance_tracking")
			.insert({
				franchise_id: payload.franchiseId,
				customer_id: payload.customerId,
			})
			.select()
			.maybeSingle();
	}
}

async function markProcessed(
	sentMessageLogId: string,
	idempotencyKey: string,
	finalText: string,
): Promise<void> {
	await supabase
		.from("sent_messages_log")
		.update({ provider_message_id: idempotencyKey, message: finalText })
		.eq("id", sentMessageLogId);
}
