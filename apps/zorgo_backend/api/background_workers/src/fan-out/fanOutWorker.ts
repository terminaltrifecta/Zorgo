import { fromZonedTime } from "date-fns-tz";
import { addHours, subDays } from "date-fns";
import type { Job } from "pg-boss";
import {
	getBoss,
	MessagingQueues as Queues,
	type PersonalMarketerRunJob,
	type OutboundSmsJob,
	CADENCE_COOLDOWN_DAYS,
	SEND_WINDOW_DEFAULT,
	JOB_SINGLETON_SECONDS,
	listCandidateCustomers,
	computeNextAllowedSendTime,
	loadCustomerBehaviorTraits,
	sampleSendTimeFromHistory,
	selectStrategyForCustomer,
	hasActiveMarketingConsent,
	generateRunContent,
} from "@zorgo/backend/messaging";
import { trackServerInteraction } from "@zorgo/backend";
import { supabase } from "../lib/supabase";

const DEFAULT_TIMEZONE = "America/Detroit";

export async function registerFanOutWorker() {
	const boss = await getBoss();

	await boss.work<PersonalMarketerRunJob>(
		Queues.RUN_FANOUT,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleRunFanout(job.data as PersonalMarketerRunJob);
			}
		},
	);
}

async function handleRunFanout(payload: PersonalMarketerRunJob) {
	const { runId, franchiseId, requestedStrategyId, promotionId } = payload;
	const dryRun =
		(process.env.MESSAGING_DRY_RUN ?? "true") === "true" || payload.dryRun;

	console.log(
		`[FAN_OUT] Run ${runId} franchise=${franchiseId} strategyOverride=${requestedStrategyId ?? "auto"} dryRun=${dryRun}`,
	);

	await markRunStatus(runId, "fanout_running");

	// 1. Pull every opted-in customer of the franchise. Per-customer
	//    strategy selection picks the right narrative for each — there
	//    are no enumerated groups any more.
	const allTargeted = await listCandidateCustomers({ franchiseId });

	// 2. Run-level AI content (cached on the run for fallback reuse).
	//    `generateRunContent` does its own franchise + promo lookups and
	//    persists the result onto the run row.
	const runContent = await generateRunContent({
		runId,
		franchiseId,
		strategyId: requestedStrategyId ?? null,
		promotionId: promotionId ?? null,
	});

	// 3. Cooldown filter (one read per franchise).
	const customerIds = allTargeted.map((c) => c.customerId);
	const recentlySent = await getRecentlySentCustomerIds(
		customerIds,
		franchiseId,
		CADENCE_COOLDOWN_DAYS,
	);

	let skippedOptOut = 0;
	let skippedCooldown = 0;
	let skippedNoStrategy = 0;
	let enqueued = 0;

	const boss = await getBoss();
	const baseFallbackTime = fromZonedTime(
		computeNextAllowedSendTime({
			now: new Date(),
			timezone: DEFAULT_TIMEZONE,
			sendWindow: SEND_WINDOW_DEFAULT,
		}),
		DEFAULT_TIMEZONE,
	);

	for (const recipient of allTargeted) {
		// Re-check consent at fanout (source of truth).
		const consentOk = await hasActiveMarketingConsent({
			franchiseId,
			customerId: recipient.customerId,
			channel: "sms",
			supabaseClient: supabase,
		}).catch(() => false);

		if (!consentOk) {
			skippedOptOut++;
			continue;
		}

		if (recentlySent.has(recipient.customerId)) {
			skippedCooldown++;
			continue;
		}

		// Per-customer strategy selection. `loadCustomerBehaviorTraits`
		// always resolves with a valid traits object (zero-valued for
		// brand-new customers) so no `.catch` fallback is needed here.
		const traits = await loadCustomerBehaviorTraits({
			franchiseId,
			customerId: recipient.customerId,
		});

		const selection = selectStrategyForCustomer({
			traits,
			overrideId: requestedStrategyId ?? null,
			hasRunPromotion: !!promotionId,
		});

		if (!selection) {
			skippedNoStrategy++;
			continue;
		}

		// Probabilistic send-time sampled from past order timestamps.
		const sampledTime = sampleSendTimeFromHistory({
			now: new Date(),
			timestamps: traits.pastOrderTimestamps,
			defaultFallback: baseFallbackTime,
		});

		// Never schedule before the franchise's send window opens.
		const scheduledFor =
			sampledTime.getTime() < baseFallbackTime.getTime()
				? baseFallbackTime
				: sampledTime;

		// Cap at 18h out so urgent runs still execute within a reasonable window.
		const maxOutTime = addHours(new Date(), 18);
		const finalTime =
			scheduledFor.getTime() > maxOutTime.getTime() ? maxOutTime : scheduledFor;

		const job: OutboundSmsJob = {
			runId,
			franchiseId,
			customerId: recipient.customerId,
			phoneNumber: recipient.phoneNumber,
			strategyId: selection.strategy.id,
			promotionId: promotionId ?? null,
			scheduledForISO: finalTime.toISOString(),
			dryRun,
			channel: "sms",
		};

		await boss.send(Queues.OUTBOUND_SMS, job, {
			startAfter: finalTime,
			singletonKey: `${runId}:${recipient.customerId}`,
			singletonSeconds: JOB_SINGLETON_SECONDS,
		});

		trackServerInteraction(
			supabase,
			"marketing_message_queued",
			"marketer",
			{
				run_id: runId,
				strategy_id: selection.strategy.id,
				channel: "sms",
				scheduled_for: finalTime.toISOString(),
				dry_run: dryRun,
			},
			{
				franchise_id: String(franchiseId),
				customer_id: String(recipient.customerId),
			},
		);

		enqueued++;
	}

	await markRunStatus(runId, "fanout_completed", {
		summary: {
			eligibleConsidered: allTargeted.length,
			enqueued,
			skipped_opt_out: skippedOptOut,
			skipped_cooldown: skippedCooldown,
			skipped_no_strategy: skippedNoStrategy,
			run_content_generated: !!runContent?.theme || !!runContent?.fallbackText,
			completed_at: new Date().toISOString(),
		},
	});

	console.log(
		`[FAN_OUT] Run ${runId} enqueued=${enqueued} optOut=${skippedOptOut} cooldown=${skippedCooldown} noStrategy=${skippedNoStrategy}`,
	);
}

async function markRunStatus(
	runId: string,
	status: string,
	extra?: Record<string, unknown>,
) {
	const update: Record<string, unknown> = {
		status,
		updated_at: new Date().toISOString(),
		...(extra ?? {}),
	};
	await supabase.from("personal_marketer_runs").update(update).eq("id", runId);
}

async function getRecentlySentCustomerIds(
	customerIds: number[],
	franchiseId: number,
	cooldownDays: number,
): Promise<Set<number>> {
	if (customerIds.length === 0) return new Set();

	const cutoff = subDays(new Date(), cooldownDays).toISOString();

	const { data, error } = await supabase
		.from("outbound_messages")
		.select("customer_id")
		.eq("franchise_id", franchiseId)
		.in("customer_id", customerIds)
		.in("status", ["sent", "scheduled", "dry_run"])
		.gte("sent_at", cutoff);

	if (error) {
		console.error(
			"[FAN_OUT] Failed to check cooldown, treating all as on cooldown:",
			error,
		);
		return new Set(customerIds);
	}

	return new Set((data ?? []).map((row) => row.customer_id));
}
