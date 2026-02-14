import type { TargetGroup } from "@zorgo/universal";
import { getBoss } from "../queue/boss";
import { supabase } from "../../../lib/clients";
import { createMessageBlastJob } from "../producer";
import { QUEUE_PERSONAL_MARKETER } from "../config";

interface OptInFranchise {
	franchise_id: number;
	personal_marketer_group: TargetGroup;
}

/**
 * Fetches all franchises that have opted into automated Personal Marketer.
 */
async function getOptInFranchises(): Promise<OptInFranchise[]> {
	const { data, error } = await supabase
		.from("franchise_marketing")
		.select("franchise_id, personal_marketer_group")
		.eq("personal_marketer", true);

	if (error) {
		console.error(
			"[PERSONAL_MARKETER] Failed to fetch opt-in franchises:",
			error,
		);
		return [];
	}

	return (data ?? []).map((row) => ({
		franchise_id: row.franchise_id,
		personal_marketer_group: row.personal_marketer_group as TargetGroup,
	}));
}

/**
 * Handles the daily Personal Marketer job.
 * Creates an "auto" blast for each opt-in franchise using their default target group.
 */
async function handlePersonalMarketerJob(): Promise<void> {
	console.log("[PERSONAL_MARKETER] Starting daily job...");

	const franchises = await getOptInFranchises();
	console.log(
		`[PERSONAL_MARKETER] Found ${franchises.length} opt-in franchises`,
	);

	for (const franchise of franchises) {
		try {
			const { blast, jobId } = await createMessageBlastJob(
				franchise.franchise_id,
				{
					type: "auto",
					targetGroup: franchise.personal_marketer_group,
					dryRun: false, // Real sends for automated blasts
				},
			);

			console.log(
				`[PERSONAL_MARKETER] Created blast for franchise ${franchise.franchise_id}: ${blast.id}`,
			);
		} catch (err) {
			console.error(
				`[PERSONAL_MARKETER] Failed to create blast for franchise ${franchise.franchise_id}:`,
				err,
			);
			// Continue with other franchises even if one fails
		}
	}

	console.log("[PERSONAL_MARKETER] Daily job completed");
}

/**
 * Registers the Personal Marketer scheduled job.
 * Runs daily at 10:00 AM (after quiet hours end).
 */
export async function registerPersonalMarketerScheduler(): Promise<void> {
	const boss = await getBoss();

	console.log("about to check timezone and stuff")

	console.log("Server timezone:", Intl.DateTimeFormat().resolvedOptions().timeZone);
	console.log("UTC offset:", new Date().getTimezoneOffset());

	// Cron format: minute hour day month dayOfWeek
	await boss.schedule(QUEUE_PERSONAL_MARKETER, "41 5 * * *", {});

	console.log("[PERSONAL_MARKETER] Scheduled daily job (10:00 AM)");

	// Register the worker to handle the scheduled job
	boss.work(QUEUE_PERSONAL_MARKETER, async () => {
		await handlePersonalMarketerJob();
	});

	console.log("[PERSONAL_MARKETER] Worker registered");
}
