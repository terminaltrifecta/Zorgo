import {
	createPersonalMarketerRun,
	getBoss,
	type CreateMarketerRunRequest,
} from "@zorgo/backend/messaging";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	cron: "30 16 * * *",
};

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId } = context;

	const dryRun = (process.env.MESSAGING_DRY_RUN ?? "true") === "true";

	const request: CreateMarketerRunRequest = {
		franchiseId,
		source: "agent",
		override: null,
		promotionId: null,
		dryRun,
	};

	try {
		const { run } = await createPersonalMarketerRun(
			{ supabase, getBoss },
			request,
		);

		console.log(
			`[PERSONAL_MARKETER] Created agent run ${run.id} for franchise ${franchiseId}`,
		);

		return [
			{
				severity: "info",
				skillData: { runId: run.id, dryRun },
			},
		];
	} catch (err: unknown) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[PERSONAL_MARKETER] Failed to create agent run for franchise ${franchiseId}:`,
			message,
		);
		return [
			{
				severity: "critical",
				skillData: { error: message },
			},
		];
	}
}
