import type { TargetGroup } from "@zorgo/universal";
import { getBoss } from "../queue/boss";
import { supabase } from "../../../lib/clients";
import { createMessageBlastJob } from "../producer";
import { Queues } from "../queues";

interface OptInFranchise {
	franchise_id: number;
	personal_marketer_group: TargetGroup;
}

async function getOptInFranchises(): Promise<OptInFranchise[]> {
	const { data, error } = await supabase
		.from("franchise_marketing")
		.select("franchise_id, personal_marketer_group")
		.eq("personal_marketer", true);

	if (error) {
		console.error("[PERSONAL_MARKETER] Failed to fetch opt-in franchises:", error);
		return [];
	}

	return (data ?? []).map((row) => ({
		franchise_id: row.franchise_id,
		personal_marketer_group: row.personal_marketer_group as TargetGroup,
	}));
}

async function handlePersonalMarketerJob(): Promise<void> {
	const franchises = await getOptInFranchises();
	console.log(`[PERSONAL_MARKETER] Processing ${franchises.length} opt-in franchises`);

	for (const franchise of franchises) {
		try {
			const { blast } = await createMessageBlastJob(
				franchise.franchise_id,
				{
					type: "auto",
					targetGroup: franchise.personal_marketer_group,
					dryRun: (process.env.MESSAGING_DRY_RUN ?? "true") === "true",
				},
			);

			console.log(`[PERSONAL_MARKETER] Created blast ${blast.id} for franchise ${franchise.franchise_id}`);
		} catch (err) {
			console.error(
				`[PERSONAL_MARKETER] Failed to create blast for franchise ${franchise.franchise_id}:`,
				err,
			);
		}
	}
}

export async function registerPersonalMarketerScheduler(): Promise<void> {
	const boss = await getBoss();

	// 05:51 UTC = ~1:51 AM ET (cron: minute hour day month dayOfWeek)
	await boss.schedule(Queues.PERSONAL_MARKETER, "51 5 * * *", {});

	await boss.work(Queues.PERSONAL_MARKETER, async () => {
		await handlePersonalMarketerJob();
	});

	console.log("[PERSONAL_MARKETER] Scheduler and worker registered");
}
