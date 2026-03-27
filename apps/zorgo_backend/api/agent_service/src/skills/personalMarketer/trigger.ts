import { createMessageBlastJob, getBoss } from "@zorgo/backend";
import type { TriggerResult } from "@zorgo/universal";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	cron: "51 5 * * *",
};

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<TriggerResult[]> {
	const { supabase, franchiseId } = context;

	const { data, error } = await supabase
		.from("franchise_marketing")
		.select("franchise_id, personal_marketer_group")
		.eq("franchise_id", franchiseId)
		.eq("personal_marketer", true)
		.maybeSingle();

	if (error) {
		console.error(
			`[PERSONAL_MARKETER] Failed to check opt-in for franchise ${franchiseId}:`,
			error,
		);
		return [
			{
				franchiseId,
				severity: "critical",
				skillData: { error: error.message },
			},
		];
	}

	if (!data) return [];

	const targetGroup = data.personal_marketer_group;

	const dryRun = (process.env.MESSAGING_DRY_RUN || "true") === "true";

	try {
		const { blast } = await createMessageBlastJob(
			{ supabase, getBoss },
			franchiseId,
			{
				type: "auto",
				targetGroup,
				dryRun,
			},
		);

		console.log(
			`[PERSONAL_MARKETER] Created auto blast ${blast.id} for franchise ${franchiseId}`,
		);

		return [
			{
				franchiseId,
				severity: "info",
				skillData: { targetGroup, blastId: blast.id },
			},
		];
	} catch (err: unknown) {
		const message = err instanceof Error ? err.message : String(err);
		console.error(
			`[PERSONAL_MARKETER] Failed to create auto blast for franchise ${franchiseId}:`,
			message,
		);
		return [
			{
				franchiseId,
				severity: "critical",
				skillData: { targetGroup, error: message },
			},
		];
	}
}
