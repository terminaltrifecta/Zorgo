import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

/**
 * Scheduling config — when should this skill's onTrigger run?
 *
 * - cron: standard cron expression (UTC). e.g. "0 6 * * *" = daily at 6 AM UTC
 * - events: domain event names that trigger this skill. e.g. ["order.completed"]
 *
 * Both are optional and composable — a skill can have cron, events, or both.
 */
export const triggerConfig: SkillTriggerConfig = {
	// cron: "0 6 * * *",
	// events: ["order.completed"],
};

/**
 * Return one entry per alert to show, or [] to skip. Only `severity` and
 * `skillData` are required; the worker adds `franchiseId` and default `locationId`.
 */
export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId, skillConfig, invokedBy } = context;

	// TODO: Query data, evaluate conditions, return results

	return [];
}
