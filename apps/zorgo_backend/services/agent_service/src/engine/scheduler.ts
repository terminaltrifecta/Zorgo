import { getBoss } from "@zorgo/backend/messaging";
import { skills } from "./registry";

export async function registerSchedules(): Promise<void> {
	const boss = await getBoss();
	const skillsArr = Array.from(skills.values());

	for (const skill of skillsArr) {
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
