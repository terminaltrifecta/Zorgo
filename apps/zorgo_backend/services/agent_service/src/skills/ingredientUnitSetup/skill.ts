import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";
import { handleResponse } from "./action";

const ingredientUnitSetup: SkillDefinition = {
	skillId: "ingredient-unit-setup",
	skillName: "Ingredient Unit Setup",
	description: "Asks restaurant owners how ingredients are typically delivered and estimates gram conversion factors so stock can be tracked in natural units like bags or cases.",
	version: 1,
	channel: "both",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
	handleResponse,
};

export default ingredientUnitSetup;
