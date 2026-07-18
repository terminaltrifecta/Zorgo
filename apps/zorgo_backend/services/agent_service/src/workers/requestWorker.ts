import { Worker } from "bullmq";
import { supabase } from "../../lib/clients";
import { skills } from "../engine/registry";
import { dispatchAlert } from "../engine/alertManager";
import { REQUEST_QUEUE } from "../lib/bullmq";
import type { SkillDefinition, SkillTriggerContext } from "../engine/types";

const connection = { url: process.env.REDIS_URL! };

async function runSkill(skill: SkillDefinition, context: SkillTriggerContext, userId: string, silent: boolean) {
	for (const r of await skill.onTrigger(context)) {
		const tr = { ...r, franchiseId: r.franchiseId ?? 0, locationId: r.locationId };
		const page = silent ? null : skill.buildAlert(tr);
		if (page) await dispatchAlert(skill, tr, page, userId).catch((e) => console.error(`[REQUEST_WORKER] dispatch failed:`, e));
	}
}

// Fired once per silent (batch) request job, when it's the last sibling in its
// batchId to reach a terminal run_status. Invokes the batch-research-digest skill
// the same way any request-triggered skill runs — general shape, not specific to
// eligibility-research — see ADR-0007.
async function maybeFireDigest(batchId: string, userId: string) {
	const { data: siblings, error } = await supabase
		.from("leads")
		.select("run_status")
		.eq("batch_id", batchId);
	if (error || !siblings) {
		console.error(`[REQUEST_WORKER] Failed to check batch ${batchId} completion:`, error);
		return;
	}

	const remaining = siblings.filter((l) => l.run_status !== "completed" && l.run_status !== "failed").length;
	if (remaining > 0) return;

	const digestSkill = skills.get("batch-research-digest");
	if (!digestSkill) return;

	const total = siblings.length;
	const failed = siblings.filter((l) => l.run_status === "failed").length;
	const context: SkillTriggerContext = {
		supabase,
		franchiseId: 0,
		skillConfig: {},
		invokedBy: { type: "request", payload: { batchId, total, failed }, userId },
	};
	await runSkill(digestSkill, context, userId, false);
}

export function startRequestWorker() {
	const worker = new Worker(
		REQUEST_QUEUE,
		async (job) => {
			const { skillId, leadId, payload, userId, silent } = job.data as {
				skillId: string;
				leadId: string;
				payload: Record<string, unknown>;
				userId: string;
				silent?: boolean;
			};

			const skill = skills.get(skillId);
			if (!skill) {
				console.error(`[REQUEST_WORKER] Skill "${skillId}" not in registry`);
				return;
			}

			await supabase
				.from("leads")
				.update({ run_status: "processing" })
				.eq("id", leadId);

			const context: SkillTriggerContext = {
				supabase,
				franchiseId: 0, // ponytail: not franchise-scoped; skill reads leadId from payload
				skillConfig: {},
				invokedBy: { type: "request", payload: { ...payload, leadId }, userId },
			};

			try {
				await runSkill(skill, context, userId, !!silent);
				const { data: completedLead } = await supabase.from("leads").update({ run_status: "completed" }).eq("id", leadId).select("batch_id").single();
				if (silent && completedLead) await maybeFireDigest(completedLead.batch_id, userId);
			} catch (err) {
				console.error(`[REQUEST_WORKER] Skill "${skillId}" failed for lead ${leadId}:`, err);
				const { data: failedLead } = await supabase.from("leads").update({ run_status: "failed" }).eq("id", leadId).select("batch_id").single();
				const errCh = supabase.channel(`agent-user:${userId}`);
				await errCh.httpSend("lead-update", { leadId, run_status: "failed" }).catch(() => {});
				supabase.removeChannel(errCh);
				if (silent && failedLead) await maybeFireDigest(failedLead.batch_id, userId);
			}
		},
		{ connection, concurrency: 5 },
	);

	worker.on("error", (err) =>
		console.error("[REQUEST_WORKER] Worker error:", err),
	);

	return worker;
}
