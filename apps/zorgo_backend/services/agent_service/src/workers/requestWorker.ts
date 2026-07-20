import { Worker } from "bullmq";
import { supabase } from "../../lib/clients";
import { skills } from "../engine/registry";
import { dispatchAlert } from "../engine/alertManager";
import { REQUEST_QUEUE } from "../lib/bullmq";
import type { SkillTriggerContext } from "../engine/types";

const connection = { url: process.env.REDIS_URL! };

export function startRequestWorker() {
	const worker = new Worker(
		REQUEST_QUEUE,
		async (job) => {
			const { skillId, leadId, payload, userId } = job.data as {
				skillId: string;
				leadId: string;
				payload: Record<string, unknown>;
				userId: string;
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
				for (const r of await skill.onTrigger(context)) {
					const tr = { ...r, franchiseId: r.franchiseId ?? 0, locationId: r.locationId };
					const page = skill.buildAlert(tr);
					if (page) await dispatchAlert(skill, tr, page, userId).catch((e) => console.error(`[REQUEST_WORKER] dispatch failed:`, e));
				}
				await supabase.from("leads").update({ run_status: "completed" }).eq("id", leadId);
			} catch (err) {
				console.error(`[REQUEST_WORKER] Skill "${skillId}" failed for lead ${leadId}:`, err);
				await supabase.from("leads").update({ run_status: "failed" }).eq("id", leadId);
				const errCh = supabase.channel(`agent-user:${userId}`);
				await errCh.httpSend("lead-update", { leadId, run_status: "failed" }).catch(() => {});
				supabase.removeChannel(errCh);
			}
		},
		{ connection, concurrency: 5, drainDelay: 30, stalledInterval: 120_000 },
	);

	worker.on("error", (err) =>
		console.error("[REQUEST_WORKER] Worker error:", err),
	);

	return worker;
}
