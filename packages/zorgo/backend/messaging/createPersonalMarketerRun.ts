import type { SupabaseClient } from "@supabase/supabase-js";
import type { PgBoss } from "pg-boss";
import {
	CreateMarketerRunBodySchema,
	type CreateMarketerRunRequest,
	type MarketerRunContent,
	type PersonalMarketerRun,
} from "../../universal/messagingSchemas";
import { MessagingQueues } from "./messagingQueues";
import type { PersonalMarketerRunJob } from "./marketerRunTypes";

export type CreateMarketerRunDeps = {
	supabase: SupabaseClient;
	getBoss: () => Promise<PgBoss>;
};

export type CreateMarketerRunResult = {
	run: PersonalMarketerRun;
	jobId: string | null;
};

/**
 * Inserts a `personal_marketer_runs` row and enqueues a fanout job.
 *
 * This is the single creation surface for both the scheduled agent
 * trigger and the (future) manual run endpoint.
 */
export async function createPersonalMarketerRun(
	deps: CreateMarketerRunDeps,
	request: CreateMarketerRunRequest,
	requestedByUserId?: string | null,
	initialRunContent?: MarketerRunContent | null,
): Promise<CreateMarketerRunResult> {
	const parsed = CreateMarketerRunBodySchema.parse(request);

	const { data: inserted, error } = await deps.supabase
		.from("personal_marketer_runs")
		.insert([
			{
				franchise_id: parsed.franchiseId,
				source: parsed.source,
				status: "created",
				requested_strategy_id: parsed.strategyId ?? null,
				requested_override: parsed.override ?? null,
				promotion_id: parsed.promotionId ?? null,
				dry_run: parsed.dryRun,
				requested_by_user_id: requestedByUserId ?? null,
				run_content: initialRunContent ?? null,
			},
		])
		.select("*")
		.single();

	if (error || !inserted) {
		throw new Error(
			`Failed to create personal_marketer_runs row: ${error?.message ?? "unknown error"}`,
		);
	}

	const payload: PersonalMarketerRunJob = {
		runId: inserted.id,
		franchiseId: parsed.franchiseId,
		dryRun: parsed.dryRun,
		source: parsed.source,
		requestedStrategyId: parsed.strategyId ?? null,
		promotionId: parsed.promotionId ?? null,
		requestedByUserId: requestedByUserId ?? null,
		createdAtISO: new Date().toISOString(),
	};

	const boss = await deps.getBoss();
	const jobId = await boss.send(MessagingQueues.RUN_FANOUT, payload, {
		singletonKey: String(inserted.id),
		singletonSeconds: 60,
	});

	await deps.supabase
		.from("personal_marketer_runs")
		.update({ status: "queued", updated_at: new Date().toISOString() })
		.eq("id", inserted.id);

	return {
		run: inserted as PersonalMarketerRun,
		jobId,
	};
}
