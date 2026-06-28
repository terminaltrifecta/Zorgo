import type { AlertPage, TriggerResult } from "@zorgo/universal";

/**
 * Build the alert UI tree that the user will see.
 *
 * Return an AlertPage with a recursive options tree, or return null
 * if this skill should act silently without user interaction.
 *
 * Each AlertPage has:
 *   - pageId: unique identifier for this step (used in response path)
 *   - title: heading shown to user
 *   - body: description text
 *   - options: array of choices, each with:
 *       - label: display text
 *       - value: programmatic identifier sent back in response
 *       - inputType: "select" | "text" | "number"
 *       - next?: another AlertPage for multi-step flows
 */
export function buildAlert(triggerResult: TriggerResult): AlertPage | null {
	// TODO: Build an alert page based on triggerResult.skillData

	// Example: simple confirmation dialog
	// return {
	// 	pageId: "confirm",
	// 	title: "Action Required",
	// 	body: "Something needs your attention.",
	// 	options: [
	// 		{ label: "Confirm", value: "confirm", inputType: "select" },
	// 		{ label: "Dismiss", value: "dismiss", inputType: "select" },
	// 	],
	// };

	return null;
}
