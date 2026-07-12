import { getBoss } from "@zorgo/backend/messaging";
import type { SkillDefinition, SkillTriggerContext } from "./types";

// Static skill imports — add new skills here.
import personalMarketer from "../skills/personalMarketer/skill";
import agentTest from "../skills/agentTest/skill";
import inventoryAlert from "../skills/inventoryAlert/skill";
import ingredientUnitSetup from "../skills/ingredientUnitSetup/skill";
import componentUnitSetup from "../skills/componentUnitSetup/skill";
import cateringBrief from "../skills/cateringBrief/skill";
import eligibilityResearch from "../skills/eligibilityResearch/skill";

export const skills: Map<string, SkillDefinition> = new Map([
	[personalMarketer.skillId, personalMarketer],
	[agentTest.skillId, agentTest],
	[cateringBrief.skillId, cateringBrief],
	[eligibilityResearch.skillId, eligibilityResearch],
	// [inventoryAlert.skillId, inventoryAlert],
	// [ingredientUnitSetup.skillId, ingredientUnitSetup],
	// [componentUnitSetup.skillId, componentUnitSetup],
]);

export function getSkillsByEvent(eventName: string): SkillDefinition[] {
	return Array.from(skills.values()).filter((skill) =>
		skill.trigger.events?.includes(eventName),
	);
}

export async function emitZorgoEvent(
	eventName: string,
	eventData: { 
		franchiseId: number; 
		locationId?: number; 
		payload: Record<string, unknown> 
	},
): Promise<void> {
	const subscribedSkills = getSkillsByEvent(eventName);

	if (subscribedSkills.length === 0) return;

	const boss = await getBoss();

	for (const skill of subscribedSkills) {
		await boss.send(`agent-${skill.skillId}`, {
			franchiseId: eventData.franchiseId,
			locationId: eventData.locationId,
			invokedBy: {
				type: "event" as const,
				eventName,
				eventPayload: eventData.payload,
			},
		});
	}

	console.log(
		`[ZORGO_EVENTS] Routed "${eventName}" to ${subscribedSkills.length} skill(s)`,
	);
}
