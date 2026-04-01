import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	cron: "0 */6 * * *",
};

const ALERT_FRACTION = 0.2;
const RESTOCK_TYPES = ["supplier_delivery", "manual_restock"];
const MIN_CORRECTIONS = 5;

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId } = context;

	const { data: locations } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (!locations?.length) return [];

	const outputs: SkillTriggerOutput[] = [];

	for (const loc of locations) {
		const [{ data: ingredients }, { data: components }] = await Promise.all([
			supabase
				.from("location_ingredients")
				.select("location_ingredient_id, current_quantity, low_threshold, ingredients(id, zorgo_ingredient_id, zorgo_ingredients(name))")
				.eq("location_id", loc.location_id),
			supabase
				.from("location_components")
				.select("location_component_id, current_quantity_grams, low_threshold, components(id, name)")
				.eq("location_id", loc.location_id),
		]);

		const refIds: { type: string; id: number; name: string; stock: number; manualThreshold: number | null }[] = [];

		for (const row of ingredients || []) {
			refIds.push({
				type: "ingredient",
				id: row.location_ingredient_id as number,
				name: (row as any).ingredients?.zorgo_ingredients?.name ?? `Ingredient ${(row as any).ingredients?.id ?? row.location_ingredient_id}`,
				stock: (row.current_quantity as number) ?? 0,
				manualThreshold: row.low_threshold as number | null,
			});
		}

		for (const row of components || []) {
			refIds.push({
				type: "component",
				id: row.location_component_id as number,
				name: (row as any).components?.name ?? `Component ${row.location_component_id}`,
				stock: (row.current_quantity_grams as number) ?? 0,
				manualThreshold: row.low_threshold as number | null,
			});
		}

		if (refIds.length === 0) continue;

		const { data: restocks } = await supabase
			.from("inventory_transactions")
			.select("reference_type, reference_id, current_stock")
			.eq("location_id", loc.location_id)
			.in("transaction_type", RESTOCK_TYPES)
			.order("created_at", { ascending: true });

		const peaksMap = new Map<string, number[]>();
		for (const r of restocks || []) {
			const key = `${r.reference_type}:${r.reference_id}`;
			const arr = peaksMap.get(key);
			if (arr) arr.push(r.current_stock as number);
			else peaksMap.set(key, [r.current_stock as number]);
		}

		const { data: existingAlerts } = await supabase
			.from("agent_alerts")
			.select("skill_data")
			.eq("skill_id", "inventory-alert")
			.eq("franchise_id", franchiseId)
			.in("status", ["pending", "seen"]);

		const activeKeys = new Set<string>();
		for (const a of existingAlerts || []) {
			const sd = a.skill_data as any;
			if (sd?.referenceType && sd?.referenceId) {
				activeKeys.add(`${sd.referenceType}:${sd.referenceId}`);
			}
		}

		for (const ref of refIds) {
			const key = `${ref.type}:${ref.id}`;

			if (activeKeys.has(key)) continue;

			const peaks = peaksMap.get(key) || [];
			let comfortableLevel: number | null = null;
			if (peaks.length >= 3) {
				const sorted = [...peaks].sort((a, b) => a - b);
				const mid = Math.floor(sorted.length / 2);
				comfortableLevel = sorted.length % 2 === 0
					? (sorted[mid - 1] + sorted[mid]) / 2
					: sorted[mid];
			} else if (peaks.length > 0) {
				comfortableLevel = peaks[peaks.length - 1];
			}

			const threshold = ref.manualThreshold ?? (comfortableLevel !== null ? comfortableLevel * ALERT_FRACTION : null);

			if (threshold === null || threshold <= 0) continue;
			if (ref.stock > threshold) continue;

			let confidenceLow = false;
			const { count } = await supabase
				.from("inventory_transactions")
				.select("id", { count: "exact", head: true })
				.eq("reference_type", ref.type)
				.eq("reference_id", ref.id)
				.eq("transaction_type", "manual_correction");

			if ((count ?? 0) < MIN_CORRECTIONS) {
				confidenceLow = true;
			}

			const severity = ref.stock <= 0 ? "critical" : "warning";

			outputs.push({
				severity,
				locationId: loc.location_id,
				skillData: {
					referenceType: ref.type,
					referenceId: ref.id,
					referenceName: ref.name,
					locationId: loc.location_id,
					currentStock: ref.stock,
					comfortableLevel,
					threshold,
					confidenceLow,
				},
			});
		}
	}

	return outputs;
}
