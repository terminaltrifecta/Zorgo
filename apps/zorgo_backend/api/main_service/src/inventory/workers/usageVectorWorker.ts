import { getBoss } from "../../messaging/queue/boss";
import { SCHEDULE_USAGE_VECTOR } from "../config";
import { supabase } from "../../../lib/clients";

const VECTOR_SIZE = 336; // 7 days × 48 half-hour slots

// Maps a UTC Date to the 0-indexed slot in the 336-vector.
// slot = day_of_week * 48 + hour * 2 + (minute >= 30 ? 1 : 0)
// day_of_week: 0 = Sunday, 6 = Saturday (matches JS getUTCDay())
function slotIndex(date: Date): number {
	const day = date.getUTCDay();
	const hour = date.getUTCHours();
	const half = date.getUTCMinutes() >= 30 ? 1 : 0;
	return day * 48 + hour * 2 + half;
}

export async function registerUsageVectorWorker() {
	const boss = await getBoss();

	// Schedule fires at :00 and :30 of every hour.
	// Each run processes the 30-minute block that just closed.
	await boss.schedule(SCHEDULE_USAGE_VECTOR, "*/30 * * * *", {});

	boss.work(SCHEDULE_USAGE_VECTOR, async () => {
		await handleUsageVectorUpdate();
	});

	console.log("[INVENTORY] Usage vector worker registered (*/30 * * * *).");
}

async function handleUsageVectorUpdate() {
	const now = new Date();

	// The block that just closed: from (now - 30min) to now.
	const blockEnd = new Date(now);
	const blockStart = new Date(now.getTime() - 30 * 60 * 1000);

	const slot = slotIndex(blockStart);

	console.log(
		`[VECTOR] Processing slot ${slot} (${blockStart.toISOString()} → ${blockEnd.toISOString()})`,
	);

	// Pull all order_deduction transactions in this 30-minute window.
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

	// Aggregate total grams deducted per (location, reference_type, reference_id).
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

	// Roll the observation into the vector for each unique reference.
	for (const { locationId, referenceType, referenceId, totalGrams } of aggregated.values()) {
		const { data: existing } = await supabase
			.from("usage_vectors")
			.select("id, vector, sample_counts")
			.eq("location_id", locationId)
			.eq("reference_type", referenceType)
			.eq("reference_id", referenceId)
			.maybeSingle();

		let vector: number[];
		let sampleCounts: number[];

		if (existing) {
			vector = [...existing.vector];
			sampleCounts = [...existing.sample_counts];
		} else {
			vector = new Array(VECTOR_SIZE).fill(0);
			sampleCounts = new Array(VECTOR_SIZE).fill(0);
		}

		// Incremental rolling average:
		// new_avg = old_avg + (observation - old_avg) / new_n
		const newCount = sampleCounts[slot] + 1;
		const newAvg = vector[slot] + (totalGrams - vector[slot]) / newCount;

		vector[slot] = newAvg;
		sampleCounts[slot] = newCount;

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
