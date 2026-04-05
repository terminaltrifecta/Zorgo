import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	// cron: "*/5 * * * *",
	events: ["agent.test"],
};

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { franchiseId, invokedBy } = context;

	const source = invokedBy.type === "cron" ? "cron" : "event";

	console.log(
		`[AGENT_TEST] franchiseId=${franchiseId} source=${source} invokedBy=${JSON.stringify(invokedBy)}`,
	);

	return [{ severity: "info", skillData: { source } }];
}
