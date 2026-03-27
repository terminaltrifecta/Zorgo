import { getBoss } from "@zorgo/backend";
import { getSkillsByEvent } from "./registry";

export async function emitZorgoEvent(
	eventName: string,
	payload: { franchiseId: number; [key: string]: unknown },
): Promise<void> {
	const subscribedSkills = getSkillsByEvent(eventName);

	if (subscribedSkills.length === 0) return;

	const boss = await getBoss();

	for (const skill of subscribedSkills) {
		await boss.send(`agent-${skill.skillId}`, {
			franchiseId: payload.franchiseId,
			invokedBy: {
				type: "event" as const,
				eventName,
				eventPayload: payload,
			},
		});
	}

	console.log(
		`[ZORGO_EVENTS] Routed "${eventName}" to ${subscribedSkills.length} skill(s)`,
	);
}
