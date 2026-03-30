import type { CreateBlastRequest, MessageBlastJob } from "./types";
import { supabase } from "../../lib/clients";
import { getBoss } from "./queue/boss";
import { Queues } from "./queues";

export async function createMessageBlastJob(
	franchiseId: number,
	request: CreateBlastRequest,
	requestedByUserId?: string,
) {
	const { data: inserted, error } = await supabase
		.from("message_blasts")
		.insert([
			{
				franchise_id: franchiseId,
				type: request.type,
				status: "created",
				target_group: request.targetGroup,
				promotion_id: request.promotionId ?? null,
				dry_run: request.dryRun ?? true,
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

	const boss = await getBoss();
	const jobId = await boss.send(Queues.BIG_BLASTS, payload, {
		singletonKey: String(inserted.id),
		singletonSeconds: 60,
	});

	await supabase
		.from("message_blasts")
		.update({ status: "queued" })
		.eq("id", inserted.id);

	return { blast: inserted, jobId };
}
