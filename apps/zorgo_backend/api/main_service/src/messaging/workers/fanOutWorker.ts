import { fromZonedTime } from "date-fns-tz";
import type { Job } from "pg-boss";
import type { MessageBlastJob } from "../types";
import { getBoss } from "../queue/boss";
import {
	BOSS_BATCH_SIZE,
	CADENCE_COOLDOWN_DAYS,
	QUEUE_BIG_BLASTS,
	QUEUE_INDIVIDUAL_SMS,
	SEND_WINDOW_DEFAULT,
	JOB_SINGLETON_SECONDS,
} from "../config";
import { supabase } from "../../../lib/clients";
import { getTargetCustomers, computeNextAllowedSendTime } from "../utils";
import { subMinutes } from "date-fns";

// Default timezone for scheduling (can be made configurable per franchise later)
const DEFAULT_TIMEZONE = "America/Detroit";

/**
 * Fan-out worker:
 * - consumes 1 big blast job
 * - selects customers by target group
 * - filters allow_marketing + cooldown
 * - enqueues one individual SMS job per customer (batched)
 */
export async function registerFanOutWorker() {
	const boss = await getBoss();

	boss.work<MessageBlastJob>(QUEUE_BIG_BLASTS, async (jobs: Job[]) => {
		for (const job of jobs) {
			const payload = job.data as MessageBlastJob;
			await handleBigBlast(payload);
		}
	});
}

async function handleBigBlast(payload: MessageBlastJob) {
	const { blastId, franchiseId, targetGroup, promotionId, dryRun } = payload;

	console.log("\n" + "=".repeat(60));
	console.log(`[FAN-OUT] Processing blast: ${blastId}`);
	console.log(`  Franchise: ${franchiseId}`);
	console.log(`  Target Group: ${targetGroup}`);
	console.log(`  Dry Run: ${dryRun}`);
	console.log("=".repeat(60));

	const targeted = await getTargetCustomers({
		franchiseId,
		targetGroup,
	});

	console.log(
		`[FAN-OUT] Found ${targeted.length} customers in "${targetGroup}" group`,
	);

	// Filter allow_marketing + cooldown
	const eligible: Array<{
		customerId: number;
		phoneNumber: string;
	}> = [];

	let skippedOptOut = 0;
	let skippedCooldown = 0;

	for (const c of targeted) {
		if (!c.allowMarketing) {
			skippedOptOut++;
			continue;
		}

		const isCooldownOk = await isOutsideCooldownWindow({
			customerId: c.customerId,
			franchiseId,
			cooldownDays: CADENCE_COOLDOWN_DAYS,
		});
		if (!isCooldownOk) {
			skippedCooldown++;
			continue;
		}

		eligible.push({ customerId: c.customerId, phoneNumber: c.phoneNumber });
	}

	console.log(`[FAN-OUT] Filtering results:`);
	console.log(`  - Eligible: ${eligible.length}`);
	console.log(`  - Skipped (opted out): ${skippedOptOut}`);
	console.log(`  - Skipped (cooldown): ${skippedCooldown}`);

	if (eligible.length === 0) {
		console.log(`[FAN-OUT] No eligible customers. Blast complete.`);
		return;
	}

	// Schedule the batch starting at the next allowed send time
	const now = new Date();
	const nextSendAt = computeNextAllowedSendTime({
		now,
		timezone: DEFAULT_TIMEZONE,
		sendWindow: SEND_WINDOW_DEFAULT,
	});

	console.log(
		`[FAN-OUT] Scheduling ${eligible.length} messages for: ${nextSendAt.toISOString()}`,
	);

	const boss = await getBoss();
	let enqueuedCount = 0;

	for (let i = 0; i < eligible.length; i += BOSS_BATCH_SIZE) {
		const batch = eligible.slice(i, i + BOSS_BATCH_SIZE);

		for (const recipient of batch) {
			const sendAfterUTC = fromZonedTime(nextSendAt, DEFAULT_TIMEZONE);

			boss.send(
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
					singletonKey: `${blastId}:${recipient.customerId}`,
					singletonSeconds: JOB_SINGLETON_SECONDS,
				},
			);
			enqueuedCount++;
		}
	}

	console.log(`[FAN-OUT] Enqueued ${enqueuedCount} individual SMS jobs`);
	console.log(`[FAN-OUT] Blast ${blastId} fan-out complete!\n`);
}

async function isOutsideCooldownWindow(params: {
	customerId: number;
	franchiseId: number;
	cooldownDays: number;
}): Promise<boolean> {
	const { customerId, franchiseId, cooldownDays } = params;
	const cutoff = subMinutes(new Date(), cooldownDays * 24 * 60);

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
