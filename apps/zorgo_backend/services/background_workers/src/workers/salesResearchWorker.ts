import type { Job } from "pg-boss";
import {
	getBoss,
	MessagingQueues as Queues,
	type EligibilityResearchJob,
} from "@zorgo/backend/messaging";
import { supabase } from "../lib/supabase";
import { fireDigestIfComplete, researchRestaurant } from "@zorgo/backend";
import { sendAlert } from "@zorgo/backend/alerts";

const PORTAL_URL = process.env.PORTAL_URL;

export async function registerSalesResearchWorker() {
	const boss = await getBoss();

	await boss.work<EligibilityResearchJob>(
		Queues.ELIGIBILITY_RESEARCH,
		{ localConcurrency: 5 }, // ponytail: pg-boss defaults to 1, restaurant research is I/O-bound so parallelize; raise if a batch still crawls
		async (jobs: Job[]) => {
			for (const job of jobs) {
				await handleEligibilityResearch(job.data as EligibilityResearchJob);
			}
		},
	);
}

async function handleEligibilityResearch(
	payload: EligibilityResearchJob,
): Promise<void> {
	const { place, batchId, userId } = payload;

	const { data: lead } = await supabase
		.from("leads")
		.select("id, metadata")
		.eq("place_id", place.place_id)
		.single();
	if (!lead) {
		console.error(
			`[SALES_RESEARCH] No lead row for place_id ${place.place_id}, skipping`,
		);
		return;
	}

	await supabase
		.from("leads")
		.update({ run_status: "processing" })
		.eq("id", lead.id);
	// Broadcast, not postgres_changes: not RLS-gated, so every viewer of the shared
	// sales table gets it regardless of who's logged in or who the lead is assigned to.
	const leadsCh = supabase.channel("sales-leads");
	await leadsCh.httpSend("lead-updated", {
		id: lead.id,
		run_status: "processing",
	});
	supabase.removeChannel(leadsCh);

	try {
		const result = await researchRestaurant(
			place.place_id,
			lead.metadata ?? undefined,
		);

		await supabase
			.from("leads")
			.update({
				run_status: "completed",
				score: result.score,
				metadata: result.metadata,
				researched_at: result.researchedAt,
			})
			.eq("id", lead.id);
		const completedCh = supabase.channel("sales-leads");
		await completedCh.httpSend("lead-updated", {
			id: lead.id,
			run_status: "completed",
			score: result.score,
			metadata: result.metadata,
			researched_at: result.researchedAt,
		});
		supabase.removeChannel(completedCh);

		console.log(
			`[SALES_RESEARCH] Completed ${result.name} — score: ${result.score}`,
		);

		const link = PORTAL_URL
			? `${PORTAL_URL}/portal/sales/${lead.id}`
			: undefined;

		await sendAlert(supabase, "dev_portal", {
			userId,
			skillId: "sales-research",
			alertPage: {
				pageId: "eligibility-result",
				title: `Research complete: ${result.name}`,
				body: `Score: ${result.score}/100. View the full report in the Sales portal.`,
				options: [],
			},
			skillData: { leadId: lead.id, name: result.name, score: result.score },
		});
		await sendAlert(supabase, "slack", {
			userId,
			text: `${result.name} scored ${result.score}${link ? `\n${link}` : ""}`,
		});
	} catch (err) {
		console.error(
			`[SALES_RESEARCH] Failed for place_id ${place.place_id}:`,
			err,
		);
		await supabase
			.from("leads")
			.update({ run_status: "failed" })
			.eq("id", lead.id);
		const failedCh = supabase.channel("sales-leads");
		await failedCh.httpSend("lead-updated", {
			id: lead.id,
			run_status: "failed",
		});
		supabase.removeChannel(failedCh);
	}

	await fireDigestIfComplete(supabase, batchId);
}
