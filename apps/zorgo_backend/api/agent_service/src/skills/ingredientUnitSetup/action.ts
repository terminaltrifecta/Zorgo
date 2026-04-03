import type { AlertResponsePath } from "@zorgo/universal";
import type { SkillResponseContext } from "../../engine/types";
import { estimateUnitGrams } from "./estimator";

interface SkillItem {
	locationIngredientId: number;
	ingredientName: string;
	locationId: number;
}

export async function handleResponse(
	responsePath: AlertResponsePath,
	context: SkillResponseContext,
): Promise<void> {
	const { supabase, triggerResult } = context;
	const data = triggerResult.skillData as { mode: string; items: SkillItem[] };
	const item = data?.items?.[0];
	if (!item) return;

	const answer = responsePath.find((e) => e.pageId === "packaging-input");
	if (!answer || answer.value === "skip") return;

	const packagingDescription = answer.value;
	const estimate = await estimateUnitGrams(item.ingredientName, packagingDescription);

	const { error } = await supabase
		.from("location_ingredients")
		.update({
			preferred_display_unit: estimate.unitName,
			grams_per_unit: estimate.gramsPerUnit,
		})
		.eq("location_ingredient_id", item.locationIngredientId);

	if (error) {
		console.error("[UNIT_SETUP] Failed to update:", error.message);
	} else {
		console.log(
			`[UNIT_SETUP] ${item.ingredientName}: ${estimate.unitName} = ${estimate.gramsPerUnit}g`,
		);
	}
}
