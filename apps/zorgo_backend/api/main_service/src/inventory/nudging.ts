import { supabase } from "../../lib/clients";
import { solveNNLS } from "./math/regression";

const ANCHOR_TYPES = ["supplier_delivery", "manual_restock", "manual_correction"];
const MIN_EXCESS_PERIODS = 1;
const CORRECTION_THRESHOLD = 0.1;

interface CorrectionPeriod {
	startTime: string;
	endTime: string;
	actualUsage: number;
}

const RESTOCK_TYPES = ["supplier_delivery", "manual_restock"];

function extractPeriods(transactions: { transaction_type: string; quantity_change: number; current_stock: number; created_at: string }[]): CorrectionPeriod[] {
	const periods: CorrectionPeriod[] = [];
	let anchorStock: number | null = null;
	let anchorTime: string | null = null;

	for (const tx of transactions) {
		if (ANCHOR_TYPES.includes(tx.transaction_type)) {
			if (anchorStock !== null && anchorTime !== null) {
				const endStock = RESTOCK_TYPES.includes(tx.transaction_type)
					? tx.current_stock - tx.quantity_change
					: tx.current_stock;
				const actualUsage = anchorStock - endStock;
				if (actualUsage > 0) {
					periods.push({ startTime: anchorTime, endTime: tx.created_at, actualUsage });
				}
			}
			anchorStock = tx.current_stock;
			anchorTime = tx.created_at;
		}
	}

	return periods;
}

export async function runNudgingForLocation(locationId: number): Promise<{ updated: number; skipped: number }> {
	let updated = 0;
	let skipped = 0;

	const { data: locIngredients, error: liErr } = await supabase
		.from("location_ingredients")
		.select("location_ingredient_id, ingredient_id")
		.eq("location_id", locationId);

	if (liErr || !locIngredients?.length) {
		console.error("[NUDGING] Failed to fetch location ingredients:", liErr);
		return { updated, skipped };
	}

	for (const li of locIngredients) {
		const result = await nudgeIngredient(locationId, li.location_ingredient_id, li.ingredient_id);
		updated += result.updated;
		skipped += result.skipped;
	}

	console.log(`[NUDGING] Location ${locationId}: updated ${updated} estimates, skipped ${skipped}`);
	return { updated, skipped };
}

async function nudgeIngredient(
	locationId: number,
	locationIngredientId: number,
	ingredientId: number,
): Promise<{ updated: number; skipped: number }> {
	let updated = 0;
	let skipped = 0;

	const [{ data: txs }, { data: componentRows }] = await Promise.all([
		supabase
			.from("inventory_transactions")
			.select("transaction_type, quantity_change, current_stock, created_at")
			.eq("reference_type", "ingredient")
			.eq("reference_id", locationIngredientId)
			.order("created_at", { ascending: true }),
		supabase
			.from("component_ingredients")
			.select("component_id, grams_per_serving, components(id, prep_ahead)")
			.eq("ingredient_id", ingredientId),
	]);

	const periods = extractPeriods(txs || []);
	if (periods.length === 0) return { updated, skipped };

	const freshComponents = (componentRows || []).filter(
		(r) => (r as any).components?.prep_ahead === false,
	);

	if (freshComponents.length === 0) return { updated, skipped };

	const componentIds = freshComponents.map((r) => r.component_id);
	const minPeriods = componentIds.length + MIN_EXCESS_PERIODS;

	if (periods.length < minPeriods) return { updated, skipped };

	const fullStart = periods[0].startTime;
	const fullEnd = periods[periods.length - 1].endTime;

	const { data: servingsData } = await supabase
		.from("order_item_components")
		.select("component_id, quantity_servings, order_items(quantity, orders(location_id, time_placed))")
		.in("component_id", componentIds)
		.gt("quantity_servings", 0);

	interface ServingsEntry { componentId: number; servings: number; timePlaced: string }
	const entries: ServingsEntry[] = [];

	for (const row of servingsData || []) {
		const order = (row as any).order_items?.orders;
		if (!order || order.location_id !== locationId) continue;
		if (order.time_placed < fullStart || order.time_placed >= fullEnd) continue;

		const itemQty = (row as any).order_items?.quantity ?? 1;
		entries.push({
			componentId: row.component_id,
			servings: (row.quantity_servings ?? 0) * itemQty,
			timePlaced: order.time_placed,
		});
	}

	entries.sort((a, b) => (a.timePlaced < b.timePlaced ? -1 : a.timePlaced > b.timePlaced ? 1 : 0));

	const X: number[][] = [];
	const Y: number[] = [];
	let cursor = 0;

	for (const period of periods) {
		const servingsMap = new Map<number, number>();
		for (const cid of componentIds) servingsMap.set(cid, 0);

		while (cursor < entries.length && entries[cursor].timePlaced < period.startTime) cursor++;

		let scan = cursor;
		while (scan < entries.length && entries[scan].timePlaced < period.endTime) {
			const e = entries[scan];
			servingsMap.set(e.componentId, (servingsMap.get(e.componentId) ?? 0) + e.servings);
			scan++;
		}

		const row = componentIds.map((cid) => servingsMap.get(cid) ?? 0);
		if (!row.some((v) => v > 0)) continue;

		X.push(row);
		Y.push(period.actualUsage);
	}

	if (X.length < minPeriods) return { updated, skipped };

	const beta = solveNNLS(X, Y);
	if (!beta) return { updated, skipped };

	interface Correction { componentId: number; ingredientId: number; estimatedRate: number; currentRate: number }
	const corrections: Correction[] = [];

	for (let i = 0; i < componentIds.length; i++) {
		const estimatedRate = Math.max(0, beta[i]);
		const currentRate = freshComponents[i].grams_per_serving ?? 0;

		if (currentRate <= 0) {
			if (estimatedRate <= 0) { skipped++; continue; }
		} else {
			const relativeDiff = Math.abs(estimatedRate - currentRate) / currentRate;
			if (relativeDiff < CORRECTION_THRESHOLD) { skipped++; continue; }
		}

		corrections.push({ componentId: componentIds[i], ingredientId, estimatedRate, currentRate });
	}

	if (corrections.length === 0) return { updated, skipped };

	const writeResults = await Promise.all(
		corrections.map((c) =>
			supabase
				.from("component_ingredients")
				.update({ grams_per_serving: c.estimatedRate })
				.eq("component_id", c.componentId)
				.eq("ingredient_id", c.ingredientId),
		),
	);

	const logRows: {
		component_id: number;
		ingredient_id: number;
		estimated_grams: number;
		confidence_score: null;
		verified: boolean;
		source: string;
		notes: string;
	}[] = [];
	for (let i = 0; i < corrections.length; i++) {
		if (writeResults[i].error) {
			console.error(`[NUDGING] Failed to update component=${corrections[i].componentId}:`, writeResults[i].error);
			skipped++;
			continue;
		}
		logRows.push({
			component_id: corrections[i].componentId,
			ingredient_id: corrections[i].ingredientId,
			estimated_grams: corrections[i].estimatedRate,
			confidence_score: null,
			verified: false,
			source: "algorithmic",
			notes: `NNLS from ${X.length} periods (was ${corrections[i].currentRate.toFixed(1)}g)`,
		});
		updated++;
	}

	if (logRows.length > 0) {
		await supabase.from("serving_size_transactions").insert(logRows);
	}

	return { updated, skipped };
}
