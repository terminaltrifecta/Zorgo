import type {
	SkillTriggerConfig,
	SkillTriggerContext,
	SkillTriggerOutput,
} from "../../engine/types";

export const triggerConfig: SkillTriggerConfig = {
	cron: "0 8 * * *",
	events: ["inventory.component_added"],
};

export async function onTrigger(
	context: SkillTriggerContext,
): Promise<SkillTriggerOutput[]> {
	const { supabase, franchiseId, invokedBy } = context;

	if (invokedBy.type === "event") {
		const payload = invokedBy.eventPayload as {
			location_component_id: number;
			component_name: string;
			location_id: number;
		};

		return [{
			severity: "info",
			skillData: {
				mode: "single",
				items: [{
					locationComponentId: payload.location_component_id,
					componentName: payload.component_name,
					locationId: payload.location_id,
				}],
			},
		}];
	}

	// Cron fallback: find non-prepped location_components missing unit setup
	const { data: locations } = await supabase
		.from("locations")
		.select("location_id")
		.eq("franchise_id", franchiseId);
	if (!locations?.length) return [];

	const locationIds = locations.map((l: any) => l.location_id);

	const { data: rows } = await supabase
		.from("location_components")
		.select(
			"location_component_id, location_id, preferred_display_unit, components(id, name)",
		)
		.in("location_id", locationIds)
		.is("grams_per_unit", null);
	if (!rows?.length) return [];

	const candidateIds = rows.map((r: any) => r.components?.id).filter(Boolean);
	if (candidateIds.length === 0) return [];

	const { data: prepped } = await supabase
		.from("component_ingredients")
		.select("component_id")
		.in("component_id", candidateIds);
	const preppedSet = new Set((prepped ?? []).map((r: any) => r.component_id));

	const pending = rows
		.filter((r: any) => !preppedSet.has(r.components?.id))
		.filter((r: any) => !r.preferred_display_unit || r.preferred_display_unit === "g")
		.slice(0, 5);
	if (pending.length === 0) return [];

	return pending.map((r: any) => ({
		severity: "info" as const,
		skillData: {
			mode: "single",
			items: [{
				locationComponentId: r.location_component_id,
				componentName: r.components?.name ?? "Unknown component",
				locationId: r.location_id,
			}],
		},
	}));
}
