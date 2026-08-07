import type {
	AgentAlertChannel,
	TriggerResult,
	AlertPage,
	AlertResponsePath,
	AgentSkillMetadata,
} from "@zorgo/universal";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface SkillTriggerConfig {
	cron?: string;
	events?: string[];
	request?: true;
}

export interface SkillTriggerContext {
	supabase: SupabaseClient;
	franchiseId: number;
	locationId?: number;
	skillConfig: Record<string, unknown>;
	invokedBy:
		| { type: "cron" }
		| { type: "event"; eventName: string; eventPayload: Record<string, unknown> }
		| { type: "request"; payload: Record<string, unknown>; userId: string };
}

/** What skills return from onTrigger; the worker fills franchiseId and default locationId. */
export type SkillTriggerOutput = Pick<TriggerResult, "severity" | "skillData"> &
	Partial<Pick<TriggerResult, "franchiseId" | "locationId">>;

export interface SkillResponseContext {
	supabase: SupabaseClient;
	franchiseId: number;
	triggerResult: TriggerResult;
	skillConfig: Record<string, unknown>;
}

export interface SkillDefinition {
	skillId: string;
	skillName: string;
	description: string;
	version: number;
	channel: AgentAlertChannel;
	/** Runs on an empty config with no `agent_skill_config` row — for obligations a franchise cannot toggle off. */
	alwaysOn?: true;
	trigger: SkillTriggerConfig;
	onTrigger: (context: SkillTriggerContext) => Promise<SkillTriggerOutput[]>;
	buildAlert: (triggerResult: TriggerResult) => AlertPage | null;
	handleResponse?: (
		responsePath: AlertResponsePath,
		context: SkillResponseContext,
	) => Promise<void>;
}
