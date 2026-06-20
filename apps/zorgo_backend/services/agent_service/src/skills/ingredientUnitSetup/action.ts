import type { AlertResponsePath } from "@zorgo/universal";
import { estimateUnitOptions } from "@zorgo/backend";
import type { SkillResponseContext } from "../../engine/types";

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

	const candidates = await estimateUnitOptions(item.ingredientName, answer.value);
	if (candidates.length === 0) return;

	const [primary, ...alternates] = candidates;

	await supabase
		.from("location_ingredient_units")
		.update({ is_default: false })
		.eq("location_ingredient_id", item.locationIngredientId);

	const rows = candidates.map((c, i) => ({
		location_ingredient_id: item.locationIngredientId,
		name: c.unitName,
		grams_per_unit: c.gramsPerUnit,
		is_default: i === 0,
		source: "ai_suggested" as const,
		updated_at: new Date().toISOString(),
	}));

	const { error: unitsErr } = await supabase
		.from("location_ingredient_units")
		.upsert(rows, { onConflict: "location_ingredient_id,name" });
	if (unitsErr) {
		console.error("[UNIT_SETUP] Units upsert failed:", unitsErr.message);
	}

	const { error: cacheErr } = await supabase
		.from("location_ingredients")
		.update({
			preferred_display_unit: primary.unitName,
			grams_per_unit: primary.gramsPerUnit,
		})
		.eq("location_ingredient_id", item.locationIngredientId);
	if (cacheErr) {
		console.error("[UNIT_SETUP] Cache update failed:", cacheErr.message);
		return;
	}

	console.log(
		`[UNIT_SETUP] ${item.ingredientName}: default=${primary.unitName} (${primary.gramsPerUnit}g)` +
		(alternates.length ? ` · also suggested: ${alternates.map((a) => a.unitName).join(", ")}` : ""),
	);
}
