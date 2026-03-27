import { getBoss } from "@zorgo/backend";
import { getAllSkills } from "./registry";

export async function registerSchedules(): Promise<void> {
	const boss = await getBoss();
	const skills = getAllSkills();

	for (const skill of skills) {
		if (!skill.trigger.cron) {
			continue;
		}
		
		// schedule all queues
		await boss.schedule(
			`agent-${skill.skillId}`,
			skill.trigger.cron,
			{},
			{
				tz: "UTC",
			},
		);
		console.log(
			`[SCHEDULER] Registered cron "${skill.trigger.cron}" for ${skill.skillId}`,
		);
	}
}
