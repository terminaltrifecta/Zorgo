import type { SupabaseClient } from "@supabase/supabase-js";
import { getBackendPostgresPool } from "@zorgo/backend";
import { sendAlert } from "@zorgo/backend/alerts";

const GREAT_FIT_SCORE = 85; // reuses scoreToLabel's "Low Hanging Fruit" band
const DIGEST_LIST_CROP = 10;
const PORTAL_URL = process.env.PORTAL_URL;

interface DigestLead {
	name: string;
	score: number | null;
	run_status: string;
	block_id: string | null;
	assigned_rep: string | null;
}

// Skipped for a batch of one — the single-lead alert already covers it. See
// docs/sales/CONTEXT.md's Digest definition.
export async function fireDigestIfComplete(supabase: SupabaseClient, batchId: string): Promise<void> {
	const { data: leads, error } = await supabase
		.from("leads")
		.select("name, score, run_status, block_id, assigned_rep")
		.eq("batch_id", batchId);
	if (error || !leads || leads.length <= 1) return;

	const remaining = leads.filter((l) => l.run_status !== "completed" && l.run_status !== "failed").length;
	if (remaining > 0) return;

	// pg_advisory_xact_lock + an atomic claim UPDATE (below) guard against two
	// leads in the same batch finishing at the same instant both observing
	// remaining===0 and both firing the digest. See ADR-0007's "Update" section.
	const pool = getBackendPostgresPool();
	const client = await pool.connect();
	let claimed = false;
	let completedBlocks: { id: string }[] = [];
	try {
		await client.query("BEGIN");
		await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [batchId]);
		const { rows } = await client.query(
			`UPDATE sales_blocks SET status = 'completed' WHERE batch_id = $1 AND status != 'completed' RETURNING id`,
			[batchId],
		);
		await client.query("COMMIT");
		claimed = rows.length > 0;
		completedBlocks = rows;
	} catch (err) {
		await client.query("ROLLBACK");
		throw err;
	} finally {
		client.release();
	}
	if (!claimed) return;

	for (const row of completedBlocks) {
		const blockCh = supabase.channel("sales-leads");
		await blockCh.httpSend("block-updated", { id: row.id, status: "completed" });
		supabase.removeChannel(blockCh);
	}

	await sendDigest(supabase, batchId, leads as DigestLead[]);
}

async function sendDigest(supabase: SupabaseClient, batchId: string, leads: DigestLead[]): Promise<void> {
	const total = leads.length;
	const failed = leads.filter((l) => l.run_status === "failed").length;
	const userId = leads.find((l) => l.assigned_rep)?.assigned_rep;
	if (!userId) return;

	const ranked = [...leads]
		.filter((l) => l.run_status === "completed")
		.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
	const listed = ranked.slice(0, DIGEST_LIST_CROP);
	const moreCount = ranked.length - listed.length;

	const blockCounts = new Map<string, number>();
	for (const lead of leads) {
		if (!lead.block_id || (lead.score ?? 0) < GREAT_FIT_SCORE) continue;
		blockCounts.set(lead.block_id, (blockCounts.get(lead.block_id) ?? 0) + 1);
	}
	const topBlocks = [...blockCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

	const listLines = listed.map((l) => `${l.name}: ${l.score}`).join("\n") + (moreCount > 0 ? `\n(...${moreCount} more)` : "");
	const blockLines = topBlocks.length
		? topBlocks.map(([blockId, count]) => `${blockId}: ${count} great fit${count === 1 ? "" : "s"}`).join("\n")
		: "none";

	const summary = failed > 0 ? `${failed} of ${total} failed. The rest are ready to review.` : `All ${total} finished successfully.`;
	const body = `${summary}\n\n${listLines}\n\nTop blocks:\n${blockLines}`;
	const link = PORTAL_URL ? `${PORTAL_URL}/portal/sales` : undefined;

	await sendAlert(supabase, "dev_portal", {
		userId,
		skillId: "sales-batch-digest",
		alertPage: { pageId: "batch-digest", title: `Batch complete (${total})`, body, options: [] },
		skillData: { batchId, total, failed },
	});

	await sendAlert(supabase, "slack", {
		userId,
		text: `Batch complete (${total}): ${summary}\n${listLines}\n\nTop blocks:\n${blockLines}${link ? `\n${link}` : ""}`,
	});
}
