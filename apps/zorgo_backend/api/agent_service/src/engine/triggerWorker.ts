import { getBoss } from "@zorgo/backend";
import { getAllSkills, getSkill } from "./registry";
import { dispatchAlert } from "./alertManager";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import type { SkillTriggerContext } from "./types";

interface TriggerJobData {
	franchiseId?: number;
	invokedBy?: SkillTriggerContext["invokedBy"];
}

async function getEnabledFranchises(skillId: string): Promise<Array<{ franchise_id: number; config: Record<string, unknown> }>> {
	const { data, error } = await supabase
		.from("agent_skill_config")
		.select("franchise_id, config")
		.eq("skill_id", skillId)
		.eq("enabled", true);

	if (error) {
		console.error(`[TRIGGER_WORKER] Failed to fetch configs for ${skillId}:`, error);
		return [];
	}

	return data ?? [];
}

async function handleTriggerJob(skillId: string, jobData: TriggerJobData): Promise<void> {
	const skill = getSkill(skillId);
	if (!skill) {
		console.error(`[TRIGGER_WORKER] Skill "${skillId}" not found in registry`);
		return;
	}

	const invokedBy: SkillTriggerContext["invokedBy"] =
		jobData.invokedBy ?? { type: "cron" };

	let franchiseConfigs: Array<{ franchise_id: number; config: Record<string, unknown> }>;

	if (jobData.franchiseId) {
		const { data } = await supabase
			.from("agent_skill_config")
			.select("franchise_id, config")
			.eq("skill_id", skillId)
			.eq("franchise_id", jobData.franchiseId)
			.eq("enabled", true)
			.maybeSingle();

		franchiseConfigs = data ? [data] : [];
	} else {
		franchiseConfigs = await getEnabledFranchises(skillId);
	}

	for (const { franchise_id, config: skillConfig } of franchiseConfigs) {
		try {
			const context: SkillTriggerContext = {
				supabase,
				franchiseId: franchise_id,
				skillConfig: skillConfig ?? {},
				invokedBy,
			};

			const results = await skill.onTrigger(context);

			if (results.length === 0) continue;

			for (const triggerResult of results) {
				trackServerInteraction(
					supabase,
					"agent_trigger_fired",
					"agent_service",
					{
						skillId: skill.skillId,
						franchiseId: franchise_id,
						locationId: triggerResult.locationId ?? null,
						triggerResultCount: results.length,
						severity: triggerResult.severity,
						skillData: triggerResult.skillData,
					},
					{ franchise_id: String(franchise_id) },
				);

				const alertPage = skill.buildAlert(triggerResult);

				if (alertPage) {
					await dispatchAlert(skill, triggerResult, alertPage);
				}
			}
		} catch (err) {
			console.error(
				`[TRIGGER_WORKER] Error processing skill "${skillId}" for franchise ${franchise_id}:`,
				err,
			);
		}
	}
}

export async function registerTriggerWorkers(): Promise<void> {
	const boss = await getBoss();
	const skills = getAllSkills();

	for (const skill of skills) {
		const queueName = `agent-${skill.skillId}`;

		await boss.createQueue(queueName);

		await boss.work(queueName, async (jobs) => {
			const job = jobs[0];
			if (!job) return;
			console.log(
				`[TRIGGER_WORKER] Processing job for skill "${skill.skillId}"`,
			);
			await handleTriggerJob(skill.skillId, (job.data ?? {}) as TriggerJobData);
		});

		console.log(`[TRIGGER_WORKER] Worker registered for queue "${queueName}"`);
	}
}
