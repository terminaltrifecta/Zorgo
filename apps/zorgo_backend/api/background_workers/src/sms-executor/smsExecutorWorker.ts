import type { Job } from "pg-boss";
import {
	getBoss,
	MessagingQueues as Queues,
	type IndividualMessageBlast,
	SHORT_URL_TTL_DAYS,
	OPT_OUT_FOOTER,
	createShortUrl,
	buildSmsText,
	sendFranchiseSms,
	type SendSmsOptions,
	getPersonalizedContent,
	type PersonalizedContent,
	hasActiveMarketingConsent,
} from "@zorgo/backend/messaging";
import { getOrder } from "@zorgo/universal/utils/orderUtils";
import { OrderSchema } from "@zorgo/universal";
import { supabase } from "../lib/supabase";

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

export async function handleIndividualSms(
	payload: IndividualMessageBlast,
	jobId: string,
) {
	const idempotencyKey = `pgboss:${jobId}`;

	if (await isAlreadyProcessed(idempotencyKey)) return;
	if (await isOptedOut(payload.franchiseId, payload.customerId)) return;

	const content = await resolveContent(payload);
	const shortUrlResult = await createAndLogShortUrl(payload, content);
	const finalText = assembleSmsText(content, shortUrlResult.shortUrl);

	if (!payload.dryRun) {
		await sendSms(payload, finalText);
	}

	await markProcessed(
		shortUrlResult.sentMessageLogId,
		idempotencyKey,
		finalText,
	);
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

async function isOptedOut(
	franchiseId: number,
	customerId: number,
): Promise<boolean> {
	try {
		return !(await hasActiveMarketingConsent({
			franchiseId,
			customerId,
			channel: "sms",
			supabaseClient: supabase,
		}));
	} catch (error) {
		console.error("[SMS_EXECUTOR] Failed to check marketing consent:", error);
		return true;
	}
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
			content.destination.kind === "order" ? content.destination.orderId : null,
		cartData: serializedCartData,
		expiresAt,
		sentAt,
		dryRun: payload.dryRun,
		destination: content.destination,
	});
}

function assembleSmsText(
	content: PersonalizedContent,
	shortUrl: string,
): string {
	const smsText = buildSmsText({
		baseText: content.text,
		shortUrl,
	});

	return `${smsText}${OPT_OUT_FOOTER}`;
}

async function sendSms(
	payload: IndividualMessageBlast,
	finalText: string,
): Promise<void> {
	const args: SendSmsOptions = {
		franchiseId: payload.franchiseId,
		to: payload.phoneNumber,
		body: finalText,
	};

	await sendFranchiseSms(args);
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
