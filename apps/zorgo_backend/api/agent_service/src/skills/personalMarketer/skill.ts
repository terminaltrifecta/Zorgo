import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";

const personalMarketer: SkillDefinition = {
	skillId: "personal-marketer",
	skillName: "Personal Marketer",
	version: 1,
	channel: "tech",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
};

export default personalMarketer;
