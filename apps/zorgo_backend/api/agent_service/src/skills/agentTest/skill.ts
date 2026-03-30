import type { SkillDefinition } from "../../engine/types";
import { triggerConfig, onTrigger } from "./trigger";
import { buildAlert } from "./alert";
import { handleResponse } from "./action";

const agentTest: SkillDefinition = {
	skillId: "agent-test",
	skillName: "Agent Test Skill",
	description: "A testing skill used to verify agent functionality and alert delivery.",
	version: 1,
	channel: "tech",
	trigger: triggerConfig,
	onTrigger,
	buildAlert,
	handleResponse
};

export default agentTest;