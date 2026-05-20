import { fromZonedTime, toZonedTime } from "date-fns-tz";
import { subDays, addDays, parse } from "date-fns";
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
} from "@zorgo/backend/messaging";
import { trackServerInteraction } from "@zorgo/backend";
import { supabase } from "../lib/supabase";
import { getLocationAffinity } from "@zorgo/backend/messaging/services/personalization";

const DEFAULT_TIMEZONE = "America/Detroit";

function getStrategyDisplayName(strategyId: string): string {
	switch (strategyId) {
		case "habitBuilder":
			return "Habit Builder";
		case "routineRescuer":
			return "Routine Rescuer";
		case "promotionalBlast":
			return "Promotional Blast";
		default:
			return strategyId;
	}
}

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
	const isBlast = payload.source === "blast";

	console.log(
		`[FAN_OUT] Run ${runId} franchise=${franchiseId} source=${payload.source} strategyOverride=${requestedStrategyId ?? "auto"} dryRun=${dryRun}`,
	);

	await markRunStatus(runId, "fanout_running");

	// 1. Pull every customer of the franchise with a phone number.
	const allTargeted = await listCandidateCustomers({ franchiseId });

	// 2. Cooldown filter — skipped for blast runs (they ignore cooldown but reset it).
	const customerIds = allTargeted.flatMap((c) =>
		typeof c.customer_id === "number" ? [c.customer_id] : [],
	);

	// new set overrides the cooldown filter
	const recentlySent = isBlast
		? new Set<number>()
		: await getRecentlySentCustomerIds(
			customerIds,
			franchiseId,
			CADENCE_COOLDOWN_DAYS,
			dryRun,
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
		if (typeof recipient.customer_id !== "number") {
			skippedNoStrategy++;
			continue;
		}

		// Re-check consent at fanout (source of truth).
		const consentOk = await hasActiveMarketingConsent({
			franchiseId,
			customerId: recipient.customer_id,
			channel: "sms",
			supabaseClient: supabase,
		}).catch(() => false);

		if (!consentOk) {
			skippedOptOut++;
			continue;
		}

		if (recentlySent.has(recipient.customer_id)) {
			skippedCooldown++;
			continue;
		}

		// Per-customer strategy selection. `loadCustomerBehaviorTraits`
		// always resolves with a valid traits object (zero-valued for
		// brand-new customers) so no `.catch` fallback is needed here.
		const traits = await loadCustomerBehaviorTraits({
			franchiseId,
			customerId: recipient.customer_id,
		});

		const selection = selectStrategyForCustomer({
			traits,
			overrideId: requestedStrategyId ?? null,
		});

		if (!selection) {
			skippedNoStrategy++;
			continue;
		}

		// Blast: uniform random stagger across today's send window.
		// Regular: probabilistic from customer's order histogram.
		const sampledTime = isBlast
			? sampleBlastSendTime(DEFAULT_TIMEZONE)
			: sampleSendTimeFromHistory({
				now: new Date(),
				histogram: traits.orderHourHistogram,
				totalObservations: traits.totalObservations,
				defaultFallback: baseFallbackTime,
			});

		// Never schedule before the franchise's send window opens.
		const scheduledFor =
			process.env.SEND_NOW === "true"
				? new Date()
				: sampledTime.getTime() < baseFallbackTime.getTime()
					? baseFallbackTime
					: sampledTime;

		// calculate their fave location
		const locationId = await getLocationAffinity(
			recipient.customer_id,
			franchiseId,
		);

		const job: OutboundSmsJob = {
			runId,
			franchiseId,
			customerId: recipient.customer_id,
			locationId,
			phoneNumber: recipient.phone,
			firstName: recipient.first_name?.trim() || null,
			strategyId: selection.strategy.id,
			promotionId: promotionId ?? null,
			sendAfterTime: scheduledFor.toISOString(),
			dryRun,
			channel: "sms",
		};

		await boss.send(Queues.OUTBOUND_SMS, job, {
			startAfter: scheduledFor,
			singletonKey: `${runId}:${recipient.customer_id}`,
			singletonSeconds: JOB_SINGLETON_SECONDS,
		});

		const strategyDisplayName = getStrategyDisplayName(selection.strategy.id);
		const customerName = [recipient.first_name, recipient.last_name]
			.map((part) => (typeof part === "string" ? part.trim() : ""))
			.filter(Boolean)
			.join(" ");
		const customerLabel = customerName || String(recipient.customer_id);

		console.log(
			`[PersonalMarketer]: Queued text by strategy [${strategyDisplayName}] to customer [${customerLabel}]`,
		);

		trackServerInteraction(
			supabase,
			"marketing_message_queued",
			"marketer",
			{
				run_id: runId,
				strategy_id: selection.strategy.id,
				channel: "sms",
				scheduled_for: scheduledFor.toISOString(),
				dry_run: dryRun,
			},
			{
				franchise_id: String(franchiseId),
				customer_id: String(recipient.customer_id),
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

function sampleBlastSendTime(timezone: string): Date {
	const now = new Date();
	const { start: startStr, end: endStr } = SEND_WINDOW_DEFAULT;
	const localNow = toZonedTime(now, timezone);

	const windowStart = fromZonedTime(parse(startStr, "HH:mm", localNow), timezone);
	const windowEnd = fromZonedTime(parse(endStr, "HH:mm", localNow), timezone);

	// If the window has already closed today, shift to tomorrow's window.
	const effectiveStart =
		now >= windowEnd
			? fromZonedTime(parse(startStr, "HH:mm", addDays(localNow, 1)), timezone)
			: now > windowStart
				? now
				: windowStart;
	const effectiveEnd =
		now >= windowEnd
			? fromZonedTime(parse(endStr, "HH:mm", addDays(localNow, 1)), timezone)
			: windowEnd;

	const windowMs = effectiveEnd.getTime() - effectiveStart.getTime();
	return new Date(effectiveStart.getTime() + Math.random() * windowMs);
}

async function getRecentlySentCustomerIds(
	customerIds: number[],
	franchiseId: number,
	cooldownDays: number,
	dryRun: boolean,
): Promise<Set<number>> {
	if (customerIds.length === 0) return new Set();

	const cutoff = subDays(new Date(), cooldownDays).toISOString();

	const { data, error } = await supabase
		.from("outbound_messages")
		.select("customer_id")
		.eq("franchise_id", franchiseId)
		.in("customer_id", customerIds)
		.in(
			"status",
			dryRun ? ["sent", "scheduled", "dry_run"] : ["sent", "scheduled"], // if its not a dry run, you can resend to them.
		)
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
