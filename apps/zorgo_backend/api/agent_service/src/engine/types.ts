import type {
	AgentAlertChannel,
	TriggerResult,
	AlertPage,
	AlertResponsePath,
} from "@zorgo/universal";
import type { SupabaseClient } from "@supabase/supabase-js";

export interface SkillTriggerConfig {
	cron?: string;
	events?: string[];
}

export interface SkillTriggerContext {
	supabase: SupabaseClient;
	franchiseId: number;
	skillConfig: Record<string, unknown>;
	invokedBy:
		| { type: "cron" }
		| {
				type: "event";
				eventName: string;
				eventPayload: Record<string, unknown>;
		  };
}

export interface SkillResponseContext {
	supabase: SupabaseClient;
	franchiseId: number;
	triggerResult: TriggerResult;
	skillConfig: Record<string, unknown>;
}

export interface SkillDefinition {
	skillId: string;
	skillName: string;
	version: number;
	channel: AgentAlertChannel;
	trigger: SkillTriggerConfig;
	onTrigger: (context: SkillTriggerContext) => Promise<TriggerResult[]>;
	buildAlert: (triggerResult: TriggerResult) => AlertPage | null;
	handleResponse?: (
		responsePath: AlertResponsePath,
		context: SkillResponseContext,
	) => Promise<void>;
}
