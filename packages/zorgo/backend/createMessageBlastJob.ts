import type { SupabaseClient } from "@supabase/supabase-js";
import type { PgBoss } from "pg-boss";
import { MessagingQueues } from "./messagingQueues";
import type { CreateBlastRequest, MessageBlastJob } from "./messageBlastTypes";

export type MessageBlastJobDeps = {
	supabase: SupabaseClient;
	getBoss: () => Promise<PgBoss>;
};

/**
 * Inserts a `message_blasts` row and enqueues a big-blasts job on the shared pg-boss.
 */
export async function createMessageBlastJob(
	deps: MessageBlastJobDeps,
	franchiseId: number,
	request: CreateBlastRequest,
	requestedByUserId?: string,
) {
	const { supabase, getBoss } = deps;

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
	const jobId = await boss.send(MessagingQueues.BIG_BLASTS, payload, {
		singletonKey: String(inserted.id),
		singletonSeconds: 60,
	});

	await supabase
		.from("message_blasts")
		.update({ status: "queued" })
		.eq("id", inserted.id);

	return { blast: inserted, jobId };
}
