import type { Job } from "pg-boss";
import {
	getBoss,
	MessagingQueues as Queues,
	type OutboundSmsJob,
	SHORT_URL_TTL_DAYS,
	OPT_OUT_FOOTER,
	createShortUrl,
	buildSmsText,
	sendFranchiseSms,
	hasActiveMarketingConsent,
	loadCustomerBehaviorTraits,
	getStrategy,
	refineForRecipient,
	type StrategyRenderResult,
} from "@zorgo/backend/messaging";
import { trackServerInteraction } from "@zorgo/backend";
import { supabase } from "../lib/supabase";

type SkipStatus = "skipped_opted_out" | "failed";

type SendStatus = "sent" | "dry_run" | "failed";

export async function registerSmsExecutorWorker() {
	const boss = await getBoss();
	await boss.work<OutboundSmsJob>(
		Queues.OUTBOUND_SMS,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleOutboundSms(job.data as OutboundSmsJob, job.id);
			}
		},
	);
}

/**
 * Top-level pipeline: ~8 linear steps.
 *
 *   1. Idempotency / opt-out gate
 *   2. Strategy lookup (registry)
 *   3. Load traits + franchise context
 *   4. Render strategy template
 *   5. Optional recipient-level AI refinement
 *   6. Pick final body
 *   7. Persist outbound + short URL atomically
 *   8. Send (or dry-run), mark processed, emit telemetry
 */
export async function handleOutboundSms(
	payload: OutboundSmsJob,
	jobId: string,
) {
	const idempotencyKey = `pgboss:${jobId}`;

	// 1.
	if (await isAlreadyProcessed(idempotencyKey)) return;

	const stillConsented = await hasActiveMarketingConsent({
		franchiseId: payload.franchiseId,
		customerId: payload.customerId,
		channel: "sms",
		supabaseClient: supabase,
	}).catch((err) => {
		console.error("[SMS_EXECUTOR] Failed to check marketing consent:", err);
		return false;
	});
	if (!stillConsented) {
		await recordSkippedOutbound(payload, "skipped_opted_out");
		return;
	}

	// 2.
	const strategy = getStrategy(payload.strategyId);
	if (!strategy) {
		console.warn(
			`[SMS_EXECUTOR] Unknown strategy ${payload.strategyId}; aborting outbound message`,
		);
		await recordSkippedOutbound(payload, "failed", "unknown_strategy");
		return;
	}

	// 3.
	const traits = await loadCustomerBehaviorTraits({
		franchiseId: payload.franchiseId,
		customerId: payload.customerId,
	});
	const franchiseName = await loadFranchiseName(payload.franchiseId);

	// 4.
	const strategyResult = await strategy.render({
		franchiseId: payload.franchiseId,
		franchiseName,
		customerId: payload.customerId,
		traits,
		promotionId: payload.promotionId ?? null,
	});

	// 5.
	const refinement = strategy.shouldRefineForRecipient(traits)
		? await refineForRecipient({
				baseText: strategyResult.text,
				franchiseName,
				traits,
				strategy,
			})
		: null;

	// 6.
	const finalText = refinement?.text ?? strategyResult.text;

	// 7.
	const shortUrlResult = await createAndLogShortUrl({
		payload,
		strategyResult,
		renderedText: finalText,
		refinement,
	});

	// 8.
	const smsBody = `${buildSmsText({
		baseText: finalText,
		shortUrl: shortUrlResult.shortUrl,
	})}${OPT_OUT_FOOTER}`;

	const { status: sendStatus, errorMessage } = await deliver(
		payload,
		smsBody,
	);

	await markProcessed({
		outboundMessageId: shortUrlResult.outboundMessageId,
		idempotencyKey,
		finalText: smsBody,
		status: sendStatus,
		errorMessage,
	});

	trackServerInteraction(
		supabase,
		sendStatus === "failed"
			? "marketing_message_failed"
			: "marketing_message_sent",
		"marketer",
		{
			run_id: payload.runId,
			outbound_message_id: shortUrlResult.outboundMessageId,
			strategy_id: strategy.id,
			strategy_variant_id: strategyResult.variantId,
			channel: payload.channel,
			dry_run: payload.dryRun,
			error: errorMessage,
		},
		{
			franchise_id: String(payload.franchiseId),
			customer_id: String(payload.customerId),
		},
	);
}

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------

async function loadFranchiseName(
	franchiseId: number,
): Promise<string> {
	const { data: franchise } = await supabase
		.from("franchises")
		.select("name")
		.eq("franchise_id", franchiseId)
		.maybeSingle();

	return franchise?.name ?? "Your favorite spot";
}

async function isAlreadyProcessed(idempotencyKey: string): Promise<boolean> {
	const { data: existing } = await supabase
		.from("outbound_messages")
		.select("id")
		.eq("provider_message_id", idempotencyKey)
		.limit(1)
		.maybeSingle();
	return !!existing;
}

async function recordSkippedOutbound(
	payload: OutboundSmsJob,
	status: SkipStatus,
	errorMessage?: string,
) {
	await supabase.from("outbound_messages").upsert(
		{
			run_id: payload.runId,
			franchise_id: payload.franchiseId,
			customer_id: payload.customerId,
			channel: payload.channel,
			status,
			strategy_id: payload.strategyId,
			recipient_address: payload.phoneNumber,
			scheduled_for: payload.scheduledForISO,
			error_message: errorMessage ?? null,
			updated_at: new Date().toISOString(),
		},
		{ onConflict: "run_id,customer_id,channel" },
	);
}

async function createAndLogShortUrl(args: {
	payload: OutboundSmsJob;
	strategyResult: StrategyRenderResult;
	renderedText: string;
	refinement: { model: string; promptVersion: string } | null;
}) {
	const { payload, strategyResult, renderedText, refinement } = args;

	const expiresAt = new Date(
		Date.now() + SHORT_URL_TTL_DAYS * 24 * 60 * 60 * 1000,
	);

	return createShortUrl({
		runId: payload.runId,
		customerId: payload.customerId,
		franchiseId: payload.franchiseId,
		phoneNumber: payload.phoneNumber,
		strategyId: payload.strategyId,
		strategyVariantId: strategyResult.variantId,
		usedFallback: strategyResult.usedFallback,
		aiRefinement: refinement,
		promotionId: strategyResult.promotionId ?? payload.promotionId ?? null,
		orderId: strategyResult.orderId ?? null,
		cartData: strategyResult.cartData ?? null,
		expiresAt,
		sentAt: new Date(),
		dryRun: payload.dryRun,
		renderedText,
		recommendationMetadata: strategyResult.recommendationMetadata ?? null,
	});
}

async function deliver(
	payload: OutboundSmsJob,
	finalText: string,
): Promise<{ status: SendStatus; errorMessage: string | null }> {
	if (payload.dryRun) return { status: "dry_run", errorMessage: null };

	try {
		await sendFranchiseSms({
			franchiseId: payload.franchiseId,
			to: payload.phoneNumber,
			body: finalText,
		});
		return { status: "sent", errorMessage: null };
	} catch (err) {
		const errorMessage = err instanceof Error ? err.message : String(err);
		console.error("[SMS_EXECUTOR] sendSms failed:", errorMessage);
		return { status: "failed", errorMessage };
	}
}

async function markProcessed(args: {
	outboundMessageId: string;
	idempotencyKey: string;
	finalText: string;
	status: SendStatus;
	errorMessage: string | null;
}): Promise<void> {
	await supabase
		.from("outbound_messages")
		.update({
			provider_message_id: args.idempotencyKey,
			rendered_text: args.finalText,
			status: args.status,
			error_message: args.errorMessage,
			sent_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
		})
		.eq("id", args.outboundMessageId);
}
