import { AgentAlertChannel } from "./agentSchemas";

export interface AgentSkillMetadata {
	id: string;
	name: string;
	description: string;
	channel: AgentAlertChannel;
}

// The backend (agent_service) is the source of truth for installed skills.
// The frontend fetches the registry from GET /alerts/registry.
export const AGENT_SKILLS: AgentSkillMetadata[] = [];
