import type { TriggerResult } from "@zorgo/universal";
import type { SkillTriggerConfig, SkillTriggerContext } from "../../engine/types";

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
 * Evaluation function — given a franchise context, determine whether
 * this skill should fire. Return an array of TriggerResults — one per
 * alert you want to dispatch. Return [] to skip silently.
 *
 * context.invokedBy tells you whether this was triggered by cron or an event,
 * so you can branch logic if needed.
 */
export async function onTrigger(
	context: SkillTriggerContext,
): Promise<TriggerResult[]> {
	const { supabase, franchiseId, skillConfig, invokedBy } = context;

	// TODO: Query data, evaluate conditions, return results

	return [];
}
