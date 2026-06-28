import type { SupabaseClient } from "@supabase/supabase-js";
import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	cron: "0 8 * * *",
	events: ["inventory.stock_changed"],
};

const ALERT_FRACTION = 0.2;
const RESTOCK_TYPES = ["supplier_delivery", "manual_restock"];
const MIN_CORRECTIONS = 5;

interface StockRef {
	type: "ingredient" | "component";
	id: number;
	name: string;
	stock: number;
	manualThreshold: number | null;
}

export async function onTrigger(context: SkillTriggerContext): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId, invokedBy } = context;

	const locationIds = invokedBy.type === "event"
		? [Number((invokedBy.eventPayload as { location_id?: number }).location_id)].filter(Boolean)
		: await listLocations(supabase, franchiseId);

	if (locationIds.length === 0) return [];

	const activeKeys = await loadActiveAlertKeys(supabase, franchiseId);

	const outputs: SkillTriggerOutput[] = [];
	for (const locationId of locationIds) {
		const found = await evaluateLocation(supabase, locationId, activeKeys);
		outputs.push(...found);
	}
	return outputs;
}

async function listLocations(supabase: SupabaseClient, franchiseId: number): Promise<number[]> {
	const { data } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);
	return (data ?? []).map((l: any) => l.location_id);
}

async function loadActiveAlertKeys(supabase: SupabaseClient, franchiseId: number): Promise<Set<string>> {
	const { data } = await supabase
		.from("agent_alerts")
		.select("skill_data")
		.eq("skill_id", "inventory-alert")
		.eq("franchise_id", franchiseId)
		.in("status", ["pending", "seen"]);

	const keys = new Set<string>();
	for (const row of data ?? []) {
		const sd = row.skill_data as any;
		if (sd?.referenceType && sd?.referenceId) keys.add(`${sd.referenceType}:${sd.referenceId}`);
	}
	return keys;
}

async function evaluateLocation(
	supabase: SupabaseClient,
	locationId: number,
	activeKeys: Set<string>,
): Promise<SkillTriggerOutput[]> {
	const refs = await loadStockRefs(supabase, locationId);
	if (refs.length === 0) return [];

	const peaks = await loadRestockPeaks(supabase, locationId);
	const observed = await loadObservedPeaks(supabase, locationId);

	const outputs: SkillTriggerOutput[] = [];
	for (const ref of refs) {
		const key = `${ref.type}:${ref.id}`;
		if (activeKeys.has(key)) continue;

		const restockPeaks = peaks.get(key) ?? [];
		const comfortableLevel = restockPeaks.length > 0
			? medianOf(restockPeaks)
			: observed.get(key) ?? null;

		const threshold = ref.manualThreshold ?? (comfortableLevel !== null ? comfortableLevel * ALERT_FRACTION : null);
		if (threshold === null || threshold <= 0) continue;
		if (ref.stock > threshold) continue;

		const confidenceLow = await hasFewCorrections(supabase, ref.type, ref.id);
		const severity = ref.stock <= 0 ? "critical" : "warning";

		outputs.push({
			severity,
			locationId,
			skillData: {
				referenceType: ref.type,
				referenceId: ref.id,
				referenceName: ref.name,
				locationId,
				currentStock: ref.stock,
				comfortableLevel,
				threshold,
				confidenceLow,
			},
		});
	}
	return outputs;
}

async function loadStockRefs(supabase: SupabaseClient, locationId: number): Promise<StockRef[]> {
	const [{ data: ingredients }, { data: components }] = await Promise.all([
		supabase
			.from("location_ingredients")
			.select(
				"location_ingredient_id, current_quantity, low_threshold, ingredients(id, zorgo_ingredients(name))",
			)
			.eq("location_id", locationId),
		supabase
			.from("location_components")
			.select("location_component_id, current_quantity_grams, low_threshold, components(id, name, prep_ahead)")
			.eq("location_id", locationId),
	]);

	const refs: StockRef[] = [];
	for (const row of ingredients ?? []) {
		refs.push({
			type: "ingredient",
			id: row.location_ingredient_id as number,
			name: (row as any).ingredients?.zorgo_ingredients?.name ?? `Ingredient ${row.location_ingredient_id}`,
			stock: (row.current_quantity as number) ?? 0,
			manualThreshold: row.low_threshold as number | null,
		});
	}
	for (const row of components ?? []) {
		// Fresh-prep components have no real stock counter; alerting on them
		// would fire on a meaningless monotonically-decreasing number.
		if ((row as any).components?.prep_ahead === false) continue;

		refs.push({
			type: "component",
			id: row.location_component_id as number,
			name: (row as any).components?.name ?? `Component ${row.location_component_id}`,
			stock: (row.current_quantity_grams as number) ?? 0,
			manualThreshold: row.low_threshold as number | null,
		});
	}
	return refs;
}

async function loadRestockPeaks(supabase: SupabaseClient, locationId: number): Promise<Map<string, number[]>> {
	const { data } = await supabase
		.from("inventory_transactions")
		.select("reference_type, reference_id, current_stock")
		.eq("location_id", locationId)
		.in("transaction_type", RESTOCK_TYPES)
		.order("created_at", { ascending: true });

	const peaks = new Map<string, number[]>();
	for (const row of data ?? []) {
		const key = `${row.reference_type}:${row.reference_id}`;
		const arr = peaks.get(key) ?? [];
		arr.push(row.current_stock as number);
		peaks.set(key, arr);
	}
	return peaks;
}

async function loadObservedPeaks(supabase: SupabaseClient, locationId: number): Promise<Map<string, number>> {
	const { data } = await supabase
		.from("inventory_transactions")
		.select("reference_type, reference_id, current_stock")
		.eq("location_id", locationId);

	const peaks = new Map<string, number>();
	for (const row of data ?? []) {
		const stock = (row.current_stock as number) ?? 0;
		if (stock <= 0) continue;
		const key = `${row.reference_type}:${row.reference_id}`;
		const prev = peaks.get(key) ?? 0;
		if (stock > prev) peaks.set(key, stock);
	}
	return peaks;
}

async function hasFewCorrections(
	supabase: SupabaseClient,
	type: "ingredient" | "component",
	id: number,
): Promise<boolean> {
	const { count } = await supabase
		.from("inventory_transactions")
		.select("id", { count: "exact", head: true })
		.eq("reference_type", type)
		.eq("reference_id", id)
		.eq("transaction_type", "manual_correction");
	return (count ?? 0) < MIN_CORRECTIONS;
}

function medianOf(values: number[]): number | null {
	if (values.length === 0) return null;
	if (values.length < 3) return values[values.length - 1];
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
