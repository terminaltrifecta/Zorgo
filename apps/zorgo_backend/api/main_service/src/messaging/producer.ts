import type { CreateBlastRequest, MessageBlastJob } from "./types";
import { supabase } from "../../lib/clients";
import { getBoss } from "./queue/boss";
import { QUEUE_BIG_BLASTS } from "./config";

function mergeMetadata(request: CreateBlastRequest): Record<string, unknown> {
	return {
		config: {
			dryRun: request.dryRun ?? true,
			cooldownDays: request.metadata?.config?.cooldownDays ?? 21,
			shortUrlTtlDays: request.metadata?.config?.shortUrlTtlDays ?? 14,
			quietHours: request.metadata?.config?.quietHours,
			staggerMinutesPerRecipient:
				request.metadata?.config?.staggerMinutesPerRecipient ?? 0,
		},
		stats: request.metadata?.stats ?? {
			targetedCount: 0,
			eligibleCount: 0,
			enqueuedCount: 0,
			sentCount: 0,
			failedCount: 0,
			clickCount: 0,
		},
		errors: request.metadata?.errors ?? [],
	};
}

export async function createMessageBlastJob(
	franchiseId: number,
	request: CreateBlastRequest,
	requestedByUserId?: string
) {
	
	
	const metadata = mergeMetadata(request);

	const { data: inserted, error } = await supabase
		.from("message_blasts")
		.insert([
			{
				franchise_id: franchiseId,
				type: request.type,
				status: "created",
				target_group: request.targetGroup,
				promotion_id: request.promotionId ?? null,
				metadata,
			},
		])
		.select("*")
		.single();

	if (error || !inserted) {
		throw new Error(
			`Failed to create message_blasts row: ${error?.message ?? "unknown error"}`,
		);
	}

	const payload: MessageBlastJob = {
		blastId: inserted.id,
		franchiseId,
		targetGroup: request.targetGroup,
		promotionId: request.promotionId ?? null,
		requestedByUserId,
		dryRun: request.dryRun ?? true,
		createdAtISO: new Date().toISOString(),
	};

	const jobId = await getBoss().send(QUEUE_BIG_BLASTS, payload, {
		singletonKey: String(inserted.id),
		singletonSeconds: 60,
	});

	await supabase
		.from("message_blasts")
		.update({ status: "queued" })
		.eq("id", inserted.id);

	return { blast: inserted, jobId };
}
