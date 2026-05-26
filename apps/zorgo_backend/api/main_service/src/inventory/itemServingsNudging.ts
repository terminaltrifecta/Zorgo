import { supabase } from "../../lib/clients";
import { solveNNLS } from "./math/regression";

/**
 * Item-level nudging.
 *
 * The companion to `nudging.ts` (which calibrates `component_ingredients.grams_per_serving`).
 * This worker calibrates the layer above it: `item_components.servings_per_item` —
 * how many recipe-servings of a component go into one menu item.
 *
 * Math
 * ----
 * For a prep-ahead component X with recipe Σ grams_per_serving = K_X grams/serving,
 * the deduction loop already subtracts (totalServings × K_X) grams from the
 * component's live stock when an order pays. We can invert that:
 *
 *     depletion_grams_in_period / K_X  =  Σ_items (item_count_i × servings_per_item_i)
 *
 * Anchor periods come from `inventory_transactions` on the component itself
 * (manual_correction / manual_restock / supplier_delivery), exactly like the
 * ingredient-level nudger.  For each period we count how many of each menu
 * item were sold and feed (X = item counts, Y = depletion-in-servings) to the
 * shared NNLS solver.  The unknowns are `servings_per_item` for each item that
 * uses the component; the regression returns one rate per item.
 */
const ANCHOR_TYPES = ["supplier_delivery", "manual_restock", "manual_correction"];
const RESTOCK_TYPES = ["supplier_delivery", "manual_restock"];
const MIN_EXCESS_PERIODS = 1;
const CORRECTION_THRESHOLD = 0.1;

interface Period {
	startTime: string;
	endTime: string;
	depletionGrams: number;
}

interface InventoryTx {
	transaction_type: string;
	quantity_change: number;
	current_stock: number;
	created_at: string;
}

export async function runItemServingsNudgingForLocation(
	locationId: number,
): Promise<{ updated: number; skipped: number }> {
	const { data: locComponents, error } = await supabase
		.from("location_components")
		.select("location_component_id, component_id, components(id, prep_ahead)")
		.eq("location_id", locationId);

	if (error || !locComponents?.length) return { updated: 0, skipped: 0 };

	let updated = 0;
	let skipped = 0;
	for (const lc of locComponents) {
		if ((lc as any).components?.prep_ahead !== true) continue;
		const result = await nudgeComponentItems(
			locationId,
			lc.location_component_id,
			lc.component_id,
		);
		updated += result.updated;
		skipped += result.skipped;
	}
	return { updated, skipped };
}

async function nudgeComponentItems(
	locationId: number,
	locationComponentId: number,
	componentId: number,
): Promise<{ updated: number; skipped: number }> {
	const [{ data: txs }, { data: recipeRows }] = await Promise.all([
		supabase
			.from("inventory_transactions")
			.select("transaction_type, quantity_change, current_stock, created_at")
			.eq("reference_type", "component")
			.eq("reference_id", locationComponentId)
			.order("created_at", { ascending: true }),
		supabase
			.from("component_ingredients")
			.select("grams_per_serving")
			.eq("component_id", componentId),
	]);

	const periods = extractPeriods((txs ?? []) as InventoryTx[]);
	if (periods.length === 0) return { updated: 0, skipped: 0 };

	const gramsPerComponentServing = (recipeRows ?? []).reduce(
		(s, r) => s + (Number(r.grams_per_serving) || 0),
		0,
	);
	if (gramsPerComponentServing <= 0) return { updated: 0, skipped: 0 };

	const { data: existingRecipe } = await supabase
		.from("item_components")
		.select("item_id, servings_per_item")
		.eq("component_id", componentId);

	const itemIds = (existingRecipe ?? []).map((r: any) => r.item_id as number);
	if (itemIds.length === 0) return { updated: 0, skipped: 0 };

	const minPeriods = itemIds.length + MIN_EXCESS_PERIODS;
	if (periods.length < minPeriods) return { updated: 0, skipped: 0 };

	const { X, Y } = await buildRegressionInputs(
		locationId,
		componentId,
		itemIds,
		periods,
		gramsPerComponentServing,
	);
	if (X.length < minPeriods) return { updated: 0, skipped: 0 };

	const beta = solveNNLS(X, Y);
	if (!beta) return { updated: 0, skipped: 0 };

	const currentRates = new Map<number, number>(
		(existingRecipe ?? []).map((r: any) => [r.item_id, Number(r.servings_per_item) || 0]),
	);

	return await applyCorrections(itemIds, beta, currentRates, componentId, X.length);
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
			const depletion = anchorStock - endStock;
			if (depletion > 0) {
				periods.push({
					startTime: anchorTime,
					endTime: tx.created_at,
					depletionGrams: depletion,
				});
			}
		}
		anchorStock = tx.current_stock;
		anchorTime = tx.created_at;
	}

	return periods;
}

async function buildRegressionInputs(
	locationId: number,
	componentId: number,
	itemIds: number[],
	periods: Period[],
	gramsPerComponentServing: number,
): Promise<{ X: number[][]; Y: number[] }> {
	const start = periods[0]!.startTime;
	const end = periods[periods.length - 1]!.endTime;

	const { data: orderRows } = await supabase
		.from("order_item_components")
		.select("component_id, order_items(item_id, quantity, orders(location_id, time_placed))")
		.eq("component_id", componentId);

	const entries: Array<{ itemId: number; quantity: number; timePlaced: string }> = [];
	for (const row of orderRows ?? []) {
		const oi = (row as any).order_items;
		const order = oi?.orders;
		if (!order || order.location_id !== locationId) continue;
		if (order.time_placed < start || order.time_placed >= end) continue;
		const itemId = oi.item_id as number;
		if (!itemIds.includes(itemId)) continue;
		entries.push({
			itemId,
			quantity: (oi.quantity ?? 1) as number,
			timePlaced: order.time_placed,
		});
	}
	entries.sort((a, b) => (a.timePlaced < b.timePlaced ? -1 : 1));

	const X: number[][] = [];
	const Y: number[] = [];
	let cursor = 0;

	for (const period of periods) {
		while (cursor < entries.length && entries[cursor]!.timePlaced < period.startTime) cursor++;

		const counts = new Map<number, number>();
		for (const id of itemIds) counts.set(id, 0);

		let scan = cursor;
		while (scan < entries.length && entries[scan]!.timePlaced < period.endTime) {
			const e = entries[scan]!;
			counts.set(e.itemId, (counts.get(e.itemId) ?? 0) + e.quantity);
			scan++;
		}

		const row = itemIds.map((id) => counts.get(id) ?? 0);
		if (!row.some((v) => v > 0)) continue;

		X.push(row);
		Y.push(period.depletionGrams / gramsPerComponentServing);
	}

	return { X, Y };
}

async function applyCorrections(
	itemIds: number[],
	beta: number[],
	currentRates: Map<number, number>,
	componentId: number,
	periodCount: number,
): Promise<{ updated: number; skipped: number }> {
	const corrections: Array<{
		itemId: number;
		estimatedRate: number;
		currentRate: number;
	}> = [];
	let skipped = 0;

	for (let i = 0; i < itemIds.length; i++) {
		const estimatedRate = Math.max(0, beta[i] ?? 0);
		const currentRate = currentRates.get(itemIds[i]!) ?? 0;

		if (currentRate <= 0 && estimatedRate <= 0) {
			skipped++;
			continue;
		}
		if (currentRate > 0) {
			const diff = Math.abs(estimatedRate - currentRate) / currentRate;
			if (diff < CORRECTION_THRESHOLD) {
				skipped++;
				continue;
			}
		}

		corrections.push({ itemId: itemIds[i]!, estimatedRate, currentRate });
	}

	if (corrections.length === 0) return { updated: 0, skipped };

	const results = await Promise.all(
		corrections.map((c) =>
			supabase
				.from("item_components")
				.update({ servings_per_item: c.estimatedRate })
				.eq("item_id", c.itemId)
				.eq("component_id", componentId),
		),
	);

	const logRows: Array<{
		item_id: number;
		component_id: number;
		estimated_servings: number;
		previous_servings: number;
		period_count: number;
		source: string;
		notes: string;
	}> = [];

	let updated = 0;
	for (let i = 0; i < corrections.length; i++) {
		if (results[i]!.error) {
			skipped++;
			continue;
		}
		logRows.push({
			item_id: corrections[i]!.itemId,
			component_id: componentId,
			estimated_servings: corrections[i]!.estimatedRate,
			previous_servings: corrections[i]!.currentRate,
			period_count: periodCount,
			source: "algorithmic",
			notes: `NNLS from ${periodCount} periods (was ${corrections[i]!.currentRate.toFixed(3)})`,
		});
		updated++;
	}

	if (logRows.length > 0) {
		await supabase.from("item_servings_transactions").insert(logRows);
	}

	return { updated, skipped };
}
