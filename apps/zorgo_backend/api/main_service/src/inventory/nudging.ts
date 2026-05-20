import { supabase } from "../../lib/clients";
import { solveNNLS } from "./math/regression";
import { runItemServingsNudgingForLocation } from "./itemServingsNudging";

const ANCHOR_TYPES = ["supplier_delivery", "manual_restock", "manual_correction"];
const RESTOCK_TYPES = ["supplier_delivery", "manual_restock"];
const MIN_EXCESS_PERIODS = 1;
const CORRECTION_THRESHOLD = 0.1;

interface Period {
	startTime: string;
	endTime: string;
	actualUsage: number;
}

interface InventoryTx {
	transaction_type: string;
	quantity_change: number;
	current_stock: number;
	created_at: string;
}

export async function runNudgingForLocation(locationId: number): Promise<{ updated: number; skipped: number }> {
	const { data: ingredients, error } = await supabase
		.from("location_ingredients")
		.select("location_ingredient_id, ingredient_id")
		.eq("location_id", locationId);

	let updated = 0;
	let skipped = 0;

	if (!error && ingredients?.length) {
		for (const li of ingredients) {
			const result = await nudgeIngredient(locationId, li.location_ingredient_id, li.ingredient_id);
			updated += result.updated;
			skipped += result.skipped;
		}
	}

	const itemPass = await runItemServingsNudgingForLocation(locationId);
	updated += itemPass.updated;
	skipped += itemPass.skipped;

	return { updated, skipped };
}

async function nudgeIngredient(
	locationId: number,
	locationIngredientId: number,
	ingredientId: number,
): Promise<{ updated: number; skipped: number }> {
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

	const periods = extractPeriods((txs ?? []) as InventoryTx[]);
	if (periods.length === 0) return { updated: 0, skipped: 0 };

	const fresh = (componentRows ?? []).filter((r) => (r as any).components?.prep_ahead === false);
	if (fresh.length === 0) return { updated: 0, skipped: 0 };

	const componentIds = fresh.map((r) => r.component_id);
	const minPeriods = componentIds.length + MIN_EXCESS_PERIODS;
	if (periods.length < minPeriods) return { updated: 0, skipped: 0 };

	const { X, Y } = await buildRegressionInputs(locationId, componentIds, periods);
	if (X.length < minPeriods) return { updated: 0, skipped: 0 };

	const beta = solveNNLS(X, Y);
	if (!beta) return { updated: 0, skipped: 0 };

	return await applyCorrections(componentIds, fresh, beta, ingredientId, X.length);
}

function extractPeriods(transactions: InventoryTx[]): Period[] {
	const periods: Period[] = [];
	let anchorStock: number | null = null;
	let anchorTime: string | null = null;

	for (const tx of transactions) {
		if (!ANCHOR_TYPES.includes(tx.transaction_type)) continue;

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

	return periods;
}

async function buildRegressionInputs(
	locationId: number,
	componentIds: number[],
	periods: Period[],
): Promise<{ X: number[][]; Y: number[] }> {
	const start = periods[0].startTime;
	const end = periods[periods.length - 1].endTime;

	const { data: servingsData } = await supabase
		.from("order_item_components")
		.select("component_id, quantity_servings, order_items(quantity, orders(location_id, time_placed))")
		.in("component_id", componentIds)
		.gt("quantity_servings", 0);

	const entries: Array<{ componentId: number; servings: number; timePlaced: string }> = [];
	for (const row of servingsData ?? []) {
		const order = (row as any).order_items?.orders;
		if (!order || order.location_id !== locationId) continue;
		if (order.time_placed < start || order.time_placed >= end) continue;

		entries.push({
			componentId: row.component_id,
			servings: (row.quantity_servings ?? 0) * ((row as any).order_items?.quantity ?? 1),
			timePlaced: order.time_placed,
		});
	}
	entries.sort((a, b) => (a.timePlaced < b.timePlaced ? -1 : 1));

	const X: number[][] = [];
	const Y: number[] = [];
	let cursor = 0;

	for (const period of periods) {
		while (cursor < entries.length && entries[cursor].timePlaced < period.startTime) cursor++;

		const servingsMap = new Map<number, number>();
		for (const cid of componentIds) servingsMap.set(cid, 0);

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

	return { X, Y };
}

async function applyCorrections(
	componentIds: number[],
	fresh: Array<{ component_id: number; grams_per_serving: number | null }>,
	beta: number[],
	ingredientId: number,
	periodCount: number,
): Promise<{ updated: number; skipped: number }> {
	const corrections: Array<{ componentId: number; estimatedRate: number; currentRate: number }> = [];
	let skipped = 0;

	for (let i = 0; i < componentIds.length; i++) {
		const estimatedRate = Math.max(0, beta[i]);
		const currentRate = fresh[i].grams_per_serving ?? 0;

		if (currentRate <= 0 && estimatedRate <= 0) { skipped++; continue; }
		if (currentRate > 0) {
			const diff = Math.abs(estimatedRate - currentRate) / currentRate;
			if (diff < CORRECTION_THRESHOLD) { skipped++; continue; }
		}

		corrections.push({ componentId: componentIds[i], estimatedRate, currentRate });
	}

	if (corrections.length === 0) return { updated: 0, skipped };

	const results = await Promise.all(
		corrections.map((c) =>
			supabase
				.from("component_ingredients")
				.update({ grams_per_serving: c.estimatedRate })
				.eq("component_id", c.componentId)
				.eq("ingredient_id", ingredientId),
		),
	);

	const logRows: Array<{
		component_id: number;
		ingredient_id: number;
		estimated_grams: number;
		confidence_score: null;
		verified: boolean;
		source: string;
		notes: string;
	}> = [];

	let updated = 0;
	for (let i = 0; i < corrections.length; i++) {
		if (results[i].error) { skipped++; continue; }
		logRows.push({
			component_id: corrections[i].componentId,
			ingredient_id: ingredientId,
			estimated_grams: corrections[i].estimatedRate,
			confidence_score: null,
			verified: false,
			source: "algorithmic",
			notes: `NNLS from ${periodCount} periods (was ${corrections[i].currentRate.toFixed(1)}g)`,
		});
		updated++;
	}

	if (logRows.length > 0) await supabase.from("serving_size_transactions").insert(logRows);

	return { updated, skipped };
}
