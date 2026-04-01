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

	await supabase.from("inventory_transactions").insert({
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

	if (d.referenceType === "ingredient") {
		await supabase
			.from("location_ingredients")
			.update({ current_quantity: newStockLevel })
			.eq("location_ingredient_id", d.referenceId);
	} else if (d.referenceType === "component") {
		await supabase
			.from("location_components")
			.update({ current_quantity_grams: newStockLevel })
			.eq("location_component_id", d.referenceId);
	}
}
