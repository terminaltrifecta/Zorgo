import type { AlertResponsePath } from "@zorgo/universal";
import type { SkillResponseContext } from "../../engine/types";

/**
 * Handle the user's response to an alert.
 *
 * responsePath is an array of { pageId, value } entries representing
 * the user's selections through the alert tree. Use .find() to locate
 * answers to specific pages by pageId.
 *
 * This function is optional — omit it from skill.ts for notification-only skills.
 */
export async function handleResponse(
	responsePath: AlertResponsePath,
	context: SkillResponseContext,
): Promise<void> {
	const { supabase, franchiseId, triggerResult, skillConfig } = context;

	// TODO: Process the user's response

	// Example: find the answer for a specific page
	// const confirmAnswer = responsePath.find((entry) => entry.pageId === "confirm");
	// if (confirmAnswer?.value === "confirm") {
	// 	// ... perform action
	// }
}
