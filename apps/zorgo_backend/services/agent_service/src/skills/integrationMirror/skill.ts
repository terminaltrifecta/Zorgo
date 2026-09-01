import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";

const integrationMirror: SkillDefinition = {
	skillId: "integration-mirror",
	skillName: "Integration Mirror",
	description:
		"Pushes paid orders to a location's connected POS integration (e.g. Square) and retracts them on cancel.",
	version: 1,
	// The per-provider "is this enabled" gate already lives in defineOutboundAction's
	// producer (outbound.ts) — no separate agent_skill_config toggle needed here.
	alwaysOn: true,
	channel: "tech",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
};

export default integrationMirror;
