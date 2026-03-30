import { fromZonedTime } from "date-fns-tz";
import { subDays } from "date-fns";
import type { Job } from "pg-boss";
import type { MessageBlastJob } from "../types";
import { getBoss } from "../queue/boss";
import { Queues } from "../queues";
import {
	CADENCE_COOLDOWN_DAYS,
	SEND_WINDOW_DEFAULT,
	JOB_SINGLETON_SECONDS,
} from "../config";
import { supabase } from "../../../lib/clients";
import { getTargetCustomers } from "../services/targeting";
import { computeNextAllowedSendTime } from "../services/personalization";

const DEFAULT_TIMEZONE = "America/Detroit";

export async function registerFanOutWorker() {
	const boss = await getBoss();

	await boss.work<MessageBlastJob>(
		Queues.BIG_BLASTS,
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleBigBlast(job.data as MessageBlastJob);
			}
		},
	);
}

async function handleBigBlast(payload: MessageBlastJob) {
	const { blastId, franchiseId, targetGroup, promotionId } = payload;
	const dryRun = (process.env.MESSAGING_DRY_RUN ?? "true") === "true" || payload.dryRun;

	console.log(`[FAN_OUT] Processing blast ${blastId} for franchise ${franchiseId} (group=${targetGroup}, dryRun=${dryRun})`);

	const targeted = await getTargetCustomers({ franchiseId, targetGroup });

	const marketingEligible = targeted.filter((c) => c.allowMarketing);
	const skippedOptOut = targeted.length - marketingEligible.length;

	const customerIds = marketingEligible.map((c) => c.customerId);
	const recentlySentIds = await getRecentlySentCustomerIds(
		customerIds,
		franchiseId,
		CADENCE_COOLDOWN_DAYS,
	);

	const eligible = marketingEligible.filter(
		(c) => !recentlySentIds.has(c.customerId),
	);
	const skippedCooldown = marketingEligible.length - eligible.length;

	console.log(
		`[FAN_OUT] Blast ${blastId}: ${eligible.length} eligible, ${skippedOptOut} opted out, ${skippedCooldown} in cooldown`,
	);

	if (eligible.length === 0) return;

	const sendAfterUTC = fromZonedTime(
		computeNextAllowedSendTime({
			now: new Date(),
			timezone: DEFAULT_TIMEZONE,
			sendWindow: SEND_WINDOW_DEFAULT,
		}),
		DEFAULT_TIMEZONE,
	);

	const boss = await getBoss();
	const sendPromises = eligible.map((recipient) =>
		boss.send(
			Queues.INDIVIDUAL_SMS,
			{
				blastId,
				franchiseId,
				customerId: recipient.customerId,
				phoneNumber: recipient.phoneNumber,
				promotionId: promotionId ?? null,
				sendAfterISO: sendAfterUTC.toISOString(),
				dryRun,
			},
			{
				startAfter: sendAfterUTC,
				singletonKey: `${blastId}:${recipient.customerId}`,
				singletonSeconds: JOB_SINGLETON_SECONDS,
			},
		),
	);

	await Promise.all(sendPromises);

	console.log(`[FAN_OUT] Blast ${blastId}: enqueued ${eligible.length} SMS jobs`);
}

/**
 * Batch-checks which customers were sent a message within the cooldown window.
 * Returns a Set of customer IDs that should be skipped.
 */
async function getRecentlySentCustomerIds(
	customerIds: number[],
	franchiseId: number,
	cooldownDays: number,
): Promise<Set<number>> {
	if (customerIds.length === 0) return new Set();

	const cutoff = subDays(new Date(), cooldownDays).toISOString();

	const { data, error } = await supabase
		.from("sent_messages_log")
		.select("customer_id")
		.eq("franchise_id", franchiseId)
		.in("customer_id", customerIds)
		.gte("sent_at", cutoff);

	if (error) {
		console.error("[FAN_OUT] Failed to check cooldown, skipping all as precaution:", error);
		return new Set(customerIds);
	}

	return new Set((data ?? []).map((row) => row.customer_id));
}
