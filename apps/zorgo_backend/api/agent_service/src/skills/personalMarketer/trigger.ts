import type { TriggerResult } from "@zorgo/universal";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
} from "../../engine/types";

const MAIN_SERVICE_URL = process.env.MAIN_SERVICE_URL;
const SECRET = process.env.ZORGO_INTERNAL_SERVICE_SECRET;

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
		return [];
	}

	if (!data) return [];

	const targetGroup = data.personal_marketer_group;

	if (!MAIN_SERVICE_URL || !SECRET) {
		console.warn(
			"[PERSONAL_MARKETER] MAIN_SERVICE_URL or ZORGO_INTERNAL_SERVICE_SECRET not set — skipping blast",
		);
	}
	
	try {
		
		// env value or default to true
		const dryRun = (process.env.MESSAGING_DRY_RUN || "true") === "true"; 
		try {
			const { blast } = await createMessageBlastJob(franchiseId, {
				type: "auto",
				targetGroup,
				dryRun
			});
	
			console.log(
				`[INTERNAL] Created auto blast ${blast.id} for franchise ${franchiseId}`,
			);
			
			// success is true
		} catch (err: any) {
			console.error(
				`[INTERNAL] Failed to create auto blast for franchise ${franchiseId}:`,
				err.message,
			);
		}
	
	} catch (err: any) {
		console.error(
			`[PERSONAL_MARKETER] Failed to create auto blast for franchise ${franchiseId}:`,
			err.message,
		);
	}

	return [
		{
			franchiseId,
			severity: "info",
			skillData: { targetGroup },
		},
	];
}
