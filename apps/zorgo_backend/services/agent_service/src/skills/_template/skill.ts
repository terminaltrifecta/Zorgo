import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";
import { handleResponse } from "./action";

/**
 * Replace "my-skill" with a unique kebab-case identifier.
 * This file ties together the trigger, alert, and action modules
 * into a single SkillDefinition that the engine auto-discovers.
 */
const mySkill: SkillDefinition = {
	skillId: "my-skill",
	skillName: "My Skill",
	description: "Short human-readable summary of what this skill does.",
	version: 1,
	channel: "tech", // "tech" | "pos" | "both"
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
	handleResponse, // omit this line if the skill has no user response
};

export default mySkill;
