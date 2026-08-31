import { getBoss, MessagingQueues, type AgentEventJob } from "@zorgo/backend/messaging";
import { skills, getSkillsByEvent } from "./registry";
import { dispatchAlert } from "./alertManager";
import { supabase } from "../../lib/clients";
import { trackServerInteraction } from "@zorgo/backend";
import type { SkillDefinition, SkillTriggerContext } from "./types";

export type AgentTriggerJobPayload = {
	franchiseId?: number;
	locationId?: number;
	invokedBy?: SkillTriggerContext["invokedBy"];
};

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

async function getFranchiseConfigs(skillId: string, franchiseId: number): Promise<Array<{ franchise_id: number; config: Record<string, unknown> }>> {
	const { data } = await supabase
		.from("agent_skill_config")
		.select("franchise_id, config")
		.eq("skill_id", skillId)
		.eq("franchise_id", franchiseId)
		.eq("enabled", true)
		.maybeSingle();

	return data ? [data] : [];
}

// When an event names a franchise but no enabled config row exists yet,
// run with default config (events are an explicit user signal). Cron stays strict.
async function getFranchiseConfigsForEvent(
	skillId: string,
	franchiseId: number,
): Promise<Array<{ franchise_id: number; config: Record<string, unknown> }>> {
	const enabled = await getFranchiseConfigs(skillId, franchiseId);
	if (enabled.length > 0) return enabled;

	const { data: anyRow } = await supabase
		.from("agent_skill_config")
		.select("enabled")
		.eq("skill_id", skillId)
		.eq("franchise_id", franchiseId)
		.maybeSingle();

	if (anyRow && anyRow.enabled === false) return [];
	return [{ franchise_id: franchiseId, config: {} }];
}

async function resolveFranchiseConfigs(
	skill: SkillDefinition,
	franchiseId: number | undefined,
	invokedByType: SkillTriggerContext["invokedBy"]["type"],
): Promise<Array<{ franchise_id: number; config: Record<string, unknown> }>> {
	if (!franchiseId) return getEnabledFranchises(skill.skillId);
	if (skill.alwaysOn) return [{ franchise_id: franchiseId, config: {} }];
	return invokedByType === "event"
		? getFranchiseConfigsForEvent(skill.skillId, franchiseId)
		: getFranchiseConfigs(skill.skillId, franchiseId);
}

async function handleTriggerJob(skillId: string, jobData: AgentTriggerJobPayload): Promise<void> {
	const skill = skills.get(skillId);
	if (!skill) {
		console.error(`[TRIGGER_WORKER] Skill "${skillId}" not found in registry`);
		return;
	}

	const invokedBy = jobData.invokedBy ?? { type: "cron" };
	const franchiseConfigs = await resolveFranchiseConfigs(
		skill,
		jobData.franchiseId,
		invokedBy.type,
	);

	if (franchiseConfigs.length === 0) {
		console.log(
			`[TRIGGER_WORKER] No enabled config for "${skillId}" (franchise=${jobData.franchiseId ?? "all"}); skipping.`,
		);
		return;
	}

	for (const { franchise_id, config: skillConfig } of franchiseConfigs) {
		try {
			const context: SkillTriggerContext = {
				supabase,
				franchiseId: franchise_id,
				locationId: jobData.locationId,
				skillConfig: skillConfig ?? {},
				invokedBy,
			};

			const results = await skill.onTrigger(context);

			for (const raw of results) {
				const triggerResult = {
					...raw,
					franchiseId: franchise_id,
					locationId: raw.locationId ?? jobData.locationId,
				};

				trackServerInteraction(
					supabase,
					"agent_trigger_fired",
					"agent_service",
					{
						skillId: skill.skillId,
						franchiseId: franchise_id,
						locationId: triggerResult.locationId,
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
	const skillsArr = Array.from(skills.values());

	for (const skill of skillsArr) {
		const queueName = `agent-${skill.skillId}`;

		await boss.createQueue(queueName);

		// Every job in the batch, not just the first: pg-boss marks the whole batch complete
		// when the handler resolves, so anything skipped here is silently discarded rather
		// than retried. Default batch size is 1 today, which is what hid it.
		await boss.work(queueName, async (jobs) => {
			for (const job of jobs) {
				console.log(
					`[TRIGGER_WORKER] Processing job for skill "${skill.skillId}"`,
				);
				await handleTriggerJob(skill.skillId, (job.data ?? {}) as AgentTriggerJobPayload);
			}
		});

		console.log(`[TRIGGER_WORKER] Worker registered for queue "${queueName}"`);
	}

	// Fan-out consumer: main_service enqueues one job per event, routing happens here so the
	// registry stays next to the skills. handleTriggerJob swallows per-skill errors, so a retry
	// of this job only ever fires on process death.
	await boss.work(MessagingQueues.AGENT_EVENTS, async (jobs) => {
		for (const job of jobs) {
			const { eventName, franchiseId, locationId, payload } = (job.data ??
				{}) as AgentEventJob;
			const subscribed = getSkillsByEvent(eventName);
			if (subscribed.length === 0) continue;

			console.log(
				`[TRIGGER_WORKER] Routing "${eventName}" to ${subscribed.length} skill(s)`,
			);

			for (const skill of subscribed) {
				await handleTriggerJob(skill.skillId, {
					franchiseId,
					locationId,
					invokedBy: { type: "event", eventName, eventPayload: payload },
				});
			}
		}
	});

	console.log(
		`[TRIGGER_WORKER] Worker registered for queue "${MessagingQueues.AGENT_EVENTS}"`,
	);
}

/** Same work as the pg-boss worker, for demos and one-off checks (no queue). */
export async function runAgentTriggerJob(
	skillId: string,
	jobData: AgentTriggerJobPayload = {},
): Promise<void> {
	await handleTriggerJob(skillId, jobData);
}
