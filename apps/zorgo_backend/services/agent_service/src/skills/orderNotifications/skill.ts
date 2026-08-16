import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";

const orderNotifications: SkillDefinition = {
	skillId: "order-notifications",
	skillName: "Order Notifications",
	description:
		"Emails and texts staff about catering orders, and emails customers their order confirmations.",
	version: 1,
	// Customer receipts are a transactional obligation, not a feature a franchise toggles.
	alwaysOn: true,
	channel: "tech",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
};

export default orderNotifications;
