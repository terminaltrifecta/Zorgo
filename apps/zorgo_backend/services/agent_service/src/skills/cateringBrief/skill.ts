import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";

const cateringBrief: SkillDefinition = {
	skillId: "catering-brief",
	skillName: "Catering Brief",
	description: "Sends a catering order brief (with PDF) to the franchise when a new catering order is placed, and periodically summarises upcoming orders.",
	version: 1,
	channel: "tech",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
};

export default cateringBrief;
