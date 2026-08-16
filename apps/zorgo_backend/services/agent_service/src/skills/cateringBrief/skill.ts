import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";

const cateringBrief: SkillDefinition = {
	skillId: "catering-brief",
	skillName: "Catering Brief",
	description: "Periodically summarises upcoming catering orders for the franchise, with a PDF per order. Per-order alerts belong to Order Notifications.",
	version: 1,
	channel: "tech",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
};

export default cateringBrief;
