import type { SkillDefinition, SkillTriggerContext } from "./types";

// Static skill imports — add new skills here.
import personalMarketer from "../skills/personalMarketer/skill";
import agentTest from "../skills/agentTest/skill";
import inventoryAlert from "../skills/inventoryAlert/skill";
import ingredientUnitSetup from "../skills/ingredientUnitSetup/skill";
import componentUnitSetup from "../skills/componentUnitSetup/skill";
import cateringBrief from "../skills/cateringBrief/skill";
import orderNotifications from "../skills/orderNotifications/skill";
import integrationMirror from "../skills/integrationMirror/skill";

export const skills: Map<string, SkillDefinition> = new Map([
	[personalMarketer.skillId, personalMarketer],
	[agentTest.skillId, agentTest],
	[cateringBrief.skillId, cateringBrief],
	[orderNotifications.skillId, orderNotifications],
	[integrationMirror.skillId, integrationMirror],
	// [inventoryAlert.skillId, inventoryAlert],
	// [ingredientUnitSetup.skillId, ingredientUnitSetup],
	// [componentUnitSetup.skillId, componentUnitSetup],
]);

export function getSkillsByEvent(eventName: string): SkillDefinition[] {
	return Array.from(skills.values()).filter((skill) =>
		skill.trigger.events?.includes(eventName),
	);
}
