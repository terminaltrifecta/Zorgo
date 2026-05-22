import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";
import { handleResponse } from "./action";

const componentUnitSetup: SkillDefinition = {
	skillId: "component-unit-setup",
	skillName: "Component Unit Setup",
	description:
		"Asks how purchased (non-prepped) components are delivered and estimates packaging weights so stock can be tracked in natural units.",
	version: 1,
	channel: "both",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
	handleResponse,
};

export default componentUnitSetup;
