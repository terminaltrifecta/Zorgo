import { addMinutes } from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import type { Job } from "pg-boss";
import type { MessageBlastJob } from "../types";
import { getBoss } from "../queue/boss";
import {
	BOSS_BATCH_SIZE,
	CADENCE_COOLDOWN_DAYS,
	QUEUE_BIG_BLASTS,
	QUEUE_INDIVIDUAL_SMS,
	QUIET_HOURS_DEFAULT,
} from "../config";
import { supabase } from "../../../lib/clients";
import { getTargetCustomers, computeNextAllowedSendTime } from "../utils";
import { incrementBlastStat } from "../../utils/messagingUtils";

/**
 * Fan-out worker:
 * - consumes 1 big blast job
 * - selects customers by target group
 * - filters allow_marketing + cooldown
 * - enqueues one individual SMS job per customer (batched)
 */
export function registerFanOutWorker() {
	const boss = getBoss();

	boss.work<MessageBlastJob>(QUEUE_BIG_BLASTS, async (jobs: Job[]) => {
		for (const job of jobs) {
			const payload = job.data as MessageBlastJob;
			await handleBigBlast(payload);
		}
	});
}

async function handleBigBlast(payload: MessageBlastJob) {
	const { blastId, franchiseId, targetGroup, promotionId, dryRun } = payload;

	// Fetch blast metadata for scheduling config (optional)
	const { data: blastRow } = await supabase
		.from("message_blasts")
		.select("metadata")
		.eq("id", blastId)
		.single();

	const metadata = (blastRow?.metadata ?? {}) as any;
	const franchiseTimezone: string =
		metadata?.config?.timezone ?? "America/Detroit";
	const quietHours =
		metadata?.config?.quietHours ?? metadata?.quietHours ?? QUIET_HOURS_DEFAULT;
	const staggerMinutesPerRecipient: number =
		metadata?.config?.staggerMinutesPerRecipient ?? 0;

	const targeted = await getTargetCustomers({
		franchiseId,
		targetGroup,
	});

	await incrementBlastStat(blastId, "targetedCount", targeted.length);

	// Filter allow_marketing + cooldown in a simple modular way
	const eligible: Array<{
		customerId: number;
		phoneNumber: string;
	}> = [];

	for (const c of targeted) {
		if (!c.allowMarketing) continue;

		const isCooldownOk = await isOutsideCooldownWindow({
			customerId: c.customerId,
			franchiseId,
			cooldownDays: CADENCE_COOLDOWN_DAYS,
		});
		if (!isCooldownOk) continue;

		eligible.push({ customerId: c.customerId, phoneNumber: c.phoneNumber });
	}

	await incrementBlastStat(blastId, "eligibleCount", eligible.length);

	// Schedule the batch starting at the next allowed send time.
	const now = new Date();
	let nextSendAt = computeNextAllowedSendTime({
		now,
		timezone: franchiseTimezone,
		quietHours,
	});

	// pg-boss expects startAfter as Date/string
	const boss = getBoss();

	for (let i = 0; i < eligible.length; i += BOSS_BATCH_SIZE) {
		const batch = eligible.slice(i, i + BOSS_BATCH_SIZE);

		const jobIds: Array<string | null> = [];
		for (const recipient of batch) {
			const sendAfter = nextSendAt;
			nextSendAt = addMinutes(nextSendAt, staggerMinutesPerRecipient);

			// Convert local scheduled time into a zoned ISO string
			const sendAfterUTC = fromZonedTime(sendAfter, franchiseTimezone);

			const id = await boss.send(
				QUEUE_INDIVIDUAL_SMS,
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
					// Best-effort idempotency: one job per customer per blast per slot.
					// If duplicates are sent within singletonSeconds, pg-boss resolves null.
					singletonKey: `${blastId}:${recipient.customerId}`,
					singletonSeconds: 60 * 60 * 24 * 7,
				},
			);
			jobIds.push(id);
		}

		await incrementBlastStat(
			blastId,
			"enqueuedCount",
			jobIds.filter(Boolean).length,
		);
	}
}

async function isOutsideCooldownWindow(params: {
	customerId: number;
	franchiseId: number;
	cooldownDays: number;
}): Promise<boolean> {
	const { customerId, franchiseId, cooldownDays } = params;
	const cutoff = addMinutes(new Date(), -cooldownDays * 24 * 60);

	// Find latest send for this customer+franchise
	const { data, error } = await supabase
		.from("sent_messages_log")
		.select("sent_at")
		.eq("customer_id", customerId)
		.eq("franchise_id", franchiseId)
		.order("sent_at", { ascending: false })
		.limit(1);

	if (error) {
		// Fail-soft: if we can't check cooldown, be conservative and skip.
		return false;
	}

	const latest = data?.[0]?.sent_at ? new Date(data[0].sent_at) : null;
	if (!latest) return true;
	return latest < cutoff;
}
