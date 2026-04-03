import { getBoss } from "../../messaging/queue/boss";
import { SCHEDULE_NUDGING } from "../config";
import { supabase } from "../../../lib/clients";
import { runNudgingForLocation } from "../nudging";

export async function registerNudgingWorker() {
	const boss = await getBoss();
	await boss.createQueue(SCHEDULE_NUDGING);

	await boss.schedule(SCHEDULE_NUDGING, "0 4 * * *", {});

	boss.work(SCHEDULE_NUDGING, async () => {
		const { data: locations } = await supabase
			.from("locations")
			.select("location_id");

		if (!locations?.length) return;

		for (const loc of locations) {
			try {
				await runNudgingForLocation(loc.location_id);
			} catch (err) {
				console.error(`[INVENTORY] Nudging failed for location ${loc.location_id}:`, err);
			}
		}
	});

	console.log("[INVENTORY] Nudging worker registered (daily 4 AM UTC).");
}
