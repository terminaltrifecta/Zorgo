import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	cron: "0 8 * * *",
	events: ["inventory.ingredient_added"],
};

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId, invokedBy } = context;

	if (invokedBy.type === "event") {
		const payload = invokedBy.eventPayload as {
			location_ingredient_id: number;
			ingredient_name: string;
			location_id: number;
		};

		return [{
			severity: "info",
			skillData: {
				mode: "single",
				items: [{
					locationIngredientId: payload.location_ingredient_id,
					ingredientName: payload.ingredient_name,
					locationId: payload.location_id,
				}],
			},
		}];
	}

	// Cron fallback: find location_ingredients that still need unit setup
	const { data: locations } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);

	if (!locations?.length) return [];

	const locationIds = locations.map((l: any) => l.location_id);

	const { data: unconfigured } = await supabase
		.from("location_ingredients")
		.select("location_ingredient_id, location_id, preferred_display_unit, ingredients(zorgo_ingredients(name))")
		.in("location_id", locationIds)
		.is("grams_per_unit", null);

	if (!unconfigured?.length) return [];

	const pending = unconfigured
		.filter((li: any) => !li.preferred_display_unit || li.preferred_display_unit === "g")
		.slice(0, 5);

	if (pending.length === 0) return [];

	return pending.map((li: any) => ({
		severity: "info" as const,
		skillData: {
			mode: "single",
			items: [{
				locationIngredientId: li.location_ingredient_id,
				ingredientName: li.ingredients?.zorgo_ingredients?.name ?? "Unknown ingredient",
				locationId: li.location_id,
			}],
		},
	}));
}
