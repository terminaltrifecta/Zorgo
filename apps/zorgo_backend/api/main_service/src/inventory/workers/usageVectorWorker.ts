import { getBoss } from "../../messaging/queue/boss";
import { SCHEDULE_USAGE_VECTOR } from "../config";
import { supabase } from "../../../lib/clients";
import { slotIndex } from "../utils";
import { emptyVector, updateSlot } from "../math/vector";

export async function registerUsageVectorWorker() {
	const boss = await getBoss();
	await boss.createQueue(SCHEDULE_USAGE_VECTOR);

	await boss.schedule(SCHEDULE_USAGE_VECTOR, "*/30 * * * *", {});

	boss.work(SCHEDULE_USAGE_VECTOR, async () => {
		await handleUsageVectorUpdate();
	});

	console.log("[INVENTORY] Usage vector worker registered (*/30 * * * *).");
}

async function handleUsageVectorUpdate() {
	const now = new Date();

	const blockEnd = new Date(now);
	const blockStart = new Date(now.getTime() - 30 * 60 * 1000);
	const slot = slotIndex(blockStart);

	console.log(
		`[VECTOR] Processing slot ${slot} (${blockStart.toISOString()} → ${blockEnd.toISOString()})`,
	);

	const { data: transactions, error } = await supabase
		.from("inventory_transactions")
		.select("location_id, reference_type, reference_id, quantity_change")
		.eq("transaction_type", "order_deduction")
		.gte("created_at", blockStart.toISOString())
		.lt("created_at", blockEnd.toISOString());

	if (error) {
		console.error("[VECTOR] Failed to fetch transactions:", error);
		return;
	}

	if (!transactions?.length) {
		console.log("[VECTOR] No order_deduction transactions in this window, skipping.");
		return;
	}

	const aggregated = new Map<string, { locationId: number; referenceType: string; referenceId: number; totalGrams: number }>();

	for (const tx of transactions) {
		const key = `${tx.location_id}:${tx.reference_type}:${tx.reference_id}`;
		const existing = aggregated.get(key);
		const grams = Math.abs(tx.quantity_change);
		if (existing) {
			existing.totalGrams += grams;
		} else {
			aggregated.set(key, {
				locationId: tx.location_id,
				referenceType: tx.reference_type,
				referenceId: tx.reference_id,
				totalGrams: grams,
			});
		}
	}

	for (const { locationId, referenceType, referenceId, totalGrams } of aggregated.values()) {
		const { data: existing } = await supabase
			.from("usage_vectors")
			.select("id, vector, sample_counts")
			.eq("location_id", locationId)
			.eq("reference_type", referenceType)
			.eq("reference_id", referenceId)
			.maybeSingle();

		const prev = existing
			? { vector: existing.vector as number[], sampleCounts: existing.sample_counts as number[] }
			: emptyVector();

		const { vector, sampleCounts, clamped } = updateSlot(prev.vector, prev.sampleCounts, slot, totalGrams);

		if (clamped) {
			console.warn(`[VECTOR] Clamped outlier for ${referenceType}:${referenceId} slot ${slot}`);
		}

		if (existing) {
			await supabase
				.from("usage_vectors")
				.update({ vector, sample_counts: sampleCounts, updated_at: now.toISOString() })
				.eq("id", existing.id);
		} else {
			await supabase
				.from("usage_vectors")
				.insert({
					location_id: locationId,
					reference_type: referenceType,
					reference_id: referenceId,
					vector,
					sample_counts: sampleCounts,
					updated_at: now.toISOString(),
				});
		}
	}

	console.log(`[VECTOR] Updated ${aggregated.size} usage vectors for slot ${slot}.`);
}
