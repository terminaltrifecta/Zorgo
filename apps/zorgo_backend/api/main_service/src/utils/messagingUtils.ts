import { supabase } from "../../lib/clients";

type BlastStatKey =
	| "targetedCount"
	| "eligibleCount"
	| "enqueuedCount"
	| "sentCount"
	| "failedCount"
	| "clickCount";

interface BlastMetadata {
	config?: Record<string, unknown>;
	stats?: Record<string, number>;
	errors?: Array<Record<string, unknown>>;
	[key: string]: unknown;
}

function getDefaultMetadata(): BlastMetadata {
	return {
		config: {},
		stats: {
			targetedCount: 0,
			eligibleCount: 0,
			enqueuedCount: 0,
			sentCount: 0,
			failedCount: 0,
			clickCount: 0,
		},
		errors: [],
	};
}

export async function incrementBlastStat(
	blastId: string,
	field: BlastStatKey,
	by = 1,
): Promise<void> {
	if (!by) return;

	const { data, error } = await supabase
		.from("message_blasts")
		.select("metadata")
		.eq("id", blastId)
		.single();

	if (error) {
		console.error("[MESSAGING] Failed to fetch blast metadata:", error);
		return;
	}

	const meta: BlastMetadata =
		(data?.metadata as BlastMetadata) ?? getDefaultMetadata();
	const stats = meta.stats ?? {};

	const next: BlastMetadata = {
		...meta,
		stats: {
			...stats,
			[field]: (stats[field] ?? 0) + by,
		},
	};

	const { error: updateError } = await supabase
		.from("message_blasts")
		.update({ metadata: next } as any)
		.eq("id", blastId);

	if (updateError) {
		console.error("[MESSAGING] Failed to update blast metadata:", updateError);
	}
}

export async function appendBlastError(params: {
	blastId: string;
	code: string;
	message: string;
	details?: Record<string, unknown>;
}): Promise<void> {
	const { blastId, code, message, details } = params;

	const { data, error } = await supabase
		.from("message_blasts")
		.select("metadata")
		.eq("id", blastId)
		.single();

	if (error) {
		console.error("[MESSAGING] Failed to fetch blast metadata:", error);
		return;
	}

	const meta: BlastMetadata =
		(data?.metadata as BlastMetadata) ?? getDefaultMetadata();
	const errors = meta.errors ?? [];

	const next: BlastMetadata = {
		...meta,
		errors: [
			...errors,
			{
				at: new Date().toISOString(),
				code,
				message,
				details,
			},
		],
	};

	const { error: updateError } = await supabase
		.from("message_blasts")
		.update({ metadata: next } as any)
		.eq("id", blastId);

	if (updateError) {
		console.error("[MESSAGING] Failed to update blast metadata:", updateError);
	}
}
