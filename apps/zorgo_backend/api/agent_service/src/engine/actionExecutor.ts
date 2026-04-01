import type { AlertResponsePath, TriggerResult } from "@zorgo/universal";
import type { SkillDefinition, SkillResponseContext } from "./types";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";

export async function executeAction(
	skill: SkillDefinition,
	alertId: string,
	responsePath: AlertResponsePath,
	triggerResult: TriggerResult,
	skillConfig: Record<string, unknown>,
): Promise<void> {
	if (!skill.handleResponse) {
		console.log(
			`[ACTION_EXECUTOR] Skill "${skill.skillId}" has no handleResponse — skipping`,
		);
		return;
	}

	const context: SkillResponseContext = {
		supabase,
		franchiseId: triggerResult.franchiseId,
		triggerResult,
		skillConfig,
	};

	try {
		await skill.handleResponse(responsePath, context);

		trackServerInteraction(
			supabase,
			"agent_action_executed",
			"agent_service",
			{
				alertId,
				skillId: skill.skillId,
				actionSummary: `Executed handleResponse for ${skill.skillId}`,
				result: { pageCount: responsePath.length },
			},
			{ franchise_id: String(triggerResult.franchiseId) },
		);

		console.log(
			`[ACTION_EXECUTOR] Executed action for alert ${alertId}, skill "${skill.skillId}"`,
		);
	} catch (err) {
		console.error(
			`[ACTION_EXECUTOR] Failed action for alert ${alertId}, skill "${skill.skillId}":`,
			err,
		);
		throw err;
	}
}
