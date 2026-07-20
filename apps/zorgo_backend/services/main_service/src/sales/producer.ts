import type { SupabaseClient } from "@supabase/supabase-js";
import { latLngToCell } from "h3-js";
import {
	getBoss,
	MessagingQueues as Queues,
	type EligibilityResearchJob,
} from "@zorgo/backend/messaging";
import { H3_RESOLUTION, type Place } from "@zorgo/universal";

// Sticky ownership: assigned_rep is only set on first insert (ignoreDuplicates),
// never touched by the update below — whoever first discovers a lead keeps it,
// while every re-research still refreshes name/address/lat/lng/batch. Single
// caller (enqueueEligibilityResearch below), so this stays private here rather
// than exported from a shared package.
async function upsertQueuedLead(
	supabase: SupabaseClient,
	place: Place,
	opts: { batchId: string; assignedRep: string },
): Promise<{ leadId: string }> {
	await supabase
		.from("leads")
		.upsert(
			{
				place_id: place.place_id,
				name: place.name,
				address: place.address ?? "",
				run_status: "queued",
				assigned_rep: opts.assignedRep,
				batch_id: opts.batchId,
			},
			{ onConflict: "place_id", ignoreDuplicates: true },
		);

	const { data: lead, error } = await supabase
		.from("leads")
		.update({
			run_status: "queued",
			name: place.name,
			address: place.address ?? "",
			lat: place.lat,
			lng: place.lng,
			block_id:
				place.block_id ?? latLngToCell(place.lat, place.lng, H3_RESOLUTION),
			batch_id: opts.batchId,
		})
		.eq("place_id", place.place_id)
		.select("id")
		.single();

	// Hono's onError only fires for `instanceof Error` (see compose.js) — a raw
	// PostgrestError object bypasses it and the client gets a bodyless 500.
	if (error || !lead)
		throw new Error(
			error?.message ??
				`Lead upsert for place_id ${place.place_id} returned no row`,
		);

	const ch = supabase.channel("sales-leads");
	await ch.httpSend("lead-updated", { id: lead.id, run_status: "queued" });
	supabase.removeChannel(ch);

	return { leadId: lead.id };
}

export async function enqueueEligibilityResearch(
	supabase: SupabaseClient,
	places: Place[],
	opts: {
		batchId: string;
		assignedRep: string;
		userId: string;
		franchiseId: number | null;
	},
): Promise<{ leadIds: string[] }> {
	const boss = await getBoss();
	const leadIds: string[] = [];

	for (const [i, place] of places.entries()) {
		try {
			const { leadId } = await upsertQueuedLead(supabase, place, opts);
			leadIds.push(leadId);

		const job: EligibilityResearchJob = {
			place,
			batchId: opts.batchId,
			assignedRep: opts.assignedRep,
			userId: opts.userId,
			franchiseId: opts.franchiseId,
		};

			const jobId = await boss.send(Queues.ELIGIBILITY_RESEARCH, job, {
				retryLimit: 2,
				retryBackoff: true,
				expireInSeconds: 120,
			});
		} catch (err) {
			console.error(
				`[SALES_ENQUEUE][DEBUG] [${i + 1}/${places.length}] FAILED for ${place.place_id}:`,
				err,
			);
			throw err;
		}
	}

	return { leadIds };
}
