import type { AlertResponsePath } from "@zorgo/universal";
import type { SkillResponseContext } from "../../engine/types";

export async function handleResponse(
	responsePath: AlertResponsePath,
	context: SkillResponseContext,
): Promise<void> {
	const { supabase, franchiseId, triggerResult } = context;

	const lowStockAnswer = responsePath.find((entry) => entry.pageId === "low-stock");
	if (lowStockAnswer?.value !== "correct") return;

	const correctionAnswer = responsePath.find((entry) => entry.pageId === "correction");
	if (!correctionAnswer) return;

	const newStockLevel = parseFloat(correctionAnswer.value);
	if (isNaN(newStockLevel) || newStockLevel < 0) return;

	const d = triggerResult.skillData as {
		referenceType: string;
		referenceId: number;
		referenceName: string;
		locationId: number;
		currentStock: number;
	};

	const quantityChange = newStockLevel - d.currentStock;

	const table = d.referenceType === "ingredient" ? "location_ingredients" : "location_components";
	const idCol = d.referenceType === "ingredient" ? "location_ingredient_id" : "location_component_id";
	const stockCol = d.referenceType === "ingredient" ? "current_quantity" : "current_quantity_grams";

	const { error: stockErr } = await supabase
		.from(table)
		.update({ [stockCol]: newStockLevel })
		.eq(idCol, d.referenceId);

	if (stockErr) {
		console.error("[INVENTORY_ALERT] Stock update failed:", stockErr.message);
		return;
	}

	const { error: txErr } = await supabase.from("inventory_transactions").insert({
		location_id: d.locationId,
		franchise_id: franchiseId,
		reference_type: d.referenceType,
		reference_id: d.referenceId,
		reference_name: d.referenceName,
		transaction_type: "manual_correction",
		quantity_change: quantityChange,
		current_stock: newStockLevel,
		notes: `Corrected via inventory alert (was ${Math.round(d.currentStock)}g)`,
	});

	if (txErr) {
		console.error("[INVENTORY_ALERT] Transaction insert failed:", txErr.message);
	}
}
