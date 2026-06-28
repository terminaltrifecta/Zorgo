import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";
import { handleResponse } from "./action";

const inventoryAlert: SkillDefinition = {
	skillId: "inventory-alert",
	skillName: "Inventory Alert",
	description: "Alerts when ingredient or component stock is running low and collects corrections to improve tracking accuracy.",
	version: 1,
	channel: "both",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
	handleResponse,
};

export default inventoryAlert;
