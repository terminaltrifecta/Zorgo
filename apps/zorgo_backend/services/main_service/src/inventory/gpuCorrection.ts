import { supabase } from "../../lib/clients";

const ALPHA = 0.2;
const MAX_DELTA_FRACTION = 0.20;
const BLOCKING_TYPES = [
	"order_deduction",
	"waste",
	"batch_prep",
	"manual_restock",
	"manual_correction",
	"supplier_delivery",
];

interface Args {
	correctionId: number;
	locationId: number;
	referenceType: "ingredient" | "component";
	referenceId: number;
	correctionStock: number;
	correctionDisplayUnit: string | null;
	correctionCreatedAt: string;
}

export async function maybeCorrectGPU(args: Args): Promise<void> {
	try {
		await runCorrection(args);
	} catch (err) {
		console.error("[GPU CORRECTION] failed:", err);
	}
}

async function runCorrection(args: Args): Promise<void> {
	const {
		correctionId, locationId, referenceType, referenceId,
		correctionStock, correctionDisplayUnit, correctionCreatedAt,
	} = args;

	if (!correctionDisplayUnit) return;

	const { data: restock } = await supabase
		.from("inventory_transactions")
		.select("id, current_stock, quantity_change, quantity_units, display_unit, created_at")
		.eq("location_id", locationId)
		.eq("reference_type", referenceType)
		.eq("reference_id", referenceId)
		.eq("transaction_type", "manual_restock")
		.eq("display_unit", correctionDisplayUnit)
		.not("quantity_units", "is", null)
		.lt("created_at", correctionCreatedAt)
		.order("created_at", { ascending: false })
		.limit(1)
		.maybeSingle();

	if (!restock || !restock.quantity_units || restock.quantity_units <= 0) return;

	const { data: blockers } = await supabase
		.from("inventory_transactions")
		.select("id")
		.eq("location_id", locationId)
		.eq("reference_type", referenceType)
		.eq("reference_id", referenceId)
		.in("transaction_type", BLOCKING_TYPES)
		.gt("created_at", restock.created_at)
		.lt("created_at", correctionCreatedAt);

	if (blockers && blockers.length > 0) return;

	const preRestockStock = Number(restock.current_stock) - Number(restock.quantity_change);
	const deltaGrams = correctionStock - preRestockStock;
	const numUnits = Number(restock.quantity_units);
	if (deltaGrams <= 0 || numUnits <= 0) return;

	const impliedGPU = deltaGrams / numUnits;

	const cfg = referenceType === "ingredient"
		? { units: "location_ingredient_units", parent: "location_ingredients", parentIdCol: "location_ingredient_id", fk: "location_ingredient_id" }
		: { units: "location_component_units",  parent: "location_components",  parentIdCol: "location_component_id",  fk: "location_component_id" };

	const { data: unitRow } = await supabase
		.from(cfg.units)
		.select("id, name, grams_per_unit, is_default")
		.eq(cfg.fk, referenceId)
		.eq("name", correctionDisplayUnit)
		.maybeSingle();

	if (!unitRow) return;

	const prior = Number(unitRow.grams_per_unit);
	if (prior <= 0) return;

	const lower = prior * (1 - MAX_DELTA_FRACTION);
	const upper = prior * (1 + MAX_DELTA_FRACTION);
	const capped = Math.min(upper, Math.max(lower, impliedGPU));
	const blended = prior + ALPHA * (capped - prior);

	if (Math.abs(blended - prior) / prior < 0.005) return;

	const { error: upErr } = await supabase
		.from(cfg.units)
		.update({ grams_per_unit: blended, updated_at: new Date().toISOString() })
		.eq("id", unitRow.id);
	if (upErr) {
		console.error("[GPU CORRECTION] unit update failed:", upErr);
		return;
	}

	if (unitRow.is_default) {
		await supabase
			.from(cfg.parent)
			.update({ grams_per_unit: blended })
			.eq(cfg.parentIdCol, referenceId);
	}

	await supabase.from("gpu_corrections").insert({
		unit_kind: referenceType,
		unit_id: unitRow.id,
		unit_name: unitRow.name,
		prior_grams_per_unit: prior,
		implied_grams_per_unit: impliedGPU,
		applied_grams_per_unit: blended,
		num_units: numUnits,
		delta_grams: deltaGrams,
		restock_transaction_id: restock.id,
		correction_transaction_id: correctionId,
	});
}
