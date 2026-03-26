import { supabase } from "../../lib/clients";
import type { OrderItem } from "@zorgo/universal";

interface DeductionEntry {
	ingredientId: number;
	gramsToDeduct: number;
	componentId: number;
	componentName: string;
}

export async function deductInventoryForOrder(
	orderId: number,
	locationId: number,
	items: OrderItem[],
): Promise<void> {
	const { data: location } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", locationId)
		.single();

	if (!location) {
		console.warn(`[INVENTORY] No location found for locationId=${locationId}, skipping deduction`);
		return;
	}

	const franchiseId = location.franchise_id;
	const deductions: DeductionEntry[] = [];

	for (const item of items) {
		if (!item.components?.length) continue;

		for (const comp of item.components) {
			if (!comp.quantity_servings || comp.quantity_servings <= 0) continue;

			const { data: mappings } = await supabase
				.from("component_ingredients")
				.select("ingredient_id, grams_per_serving")
				.eq("component_id", comp.id);

			if (!mappings?.length) continue;

			for (const mapping of mappings) {
				if (!mapping.grams_per_serving || mapping.grams_per_serving <= 0) continue;

				deductions.push({
					ingredientId: mapping.ingredient_id,
					gramsToDeduct: mapping.grams_per_serving * comp.quantity_servings * item.quantity,
					componentId: comp.id,
					componentName: comp.name || `component_${comp.id}`,
				});
			}
		}
	}

	if (!deductions.length) return;

	// Track cumulative stock changes per ingredient so sequential inserts
	// for the same ingredient within one order stay consistent.
	const stockDeltas = new Map<number, number>();

	for (const d of deductions) {
		const { data: locIngredient } = await supabase
			.from("location_ingredients")
			.select("location_ingredient_id, current_quantity, ingredient_id, ingredients(zorgo_ingredient_id, zorgo_ingredients(name))")
			.eq("location_id", locationId)
			.eq("ingredient_id", d.ingredientId)
			.maybeSingle();

		if (!locIngredient) continue;

		const ingredientName =
			(locIngredient as any).ingredients?.zorgo_ingredients?.name || `ingredient_${d.ingredientId}`;

		const priorDelta = stockDeltas.get(d.ingredientId) ?? 0;
		const baseStock = (locIngredient.current_quantity ?? 0) + priorDelta;
		const newStock = baseStock - d.gramsToDeduct;

		stockDeltas.set(d.ingredientId, priorDelta - d.gramsToDeduct);

		const { data: sst } = await supabase
			.from("serving_size_transactions")
			.select("confidence_score")
			.eq("component_id", d.componentId)
			.eq("ingredient_id", d.ingredientId)
			.order("created_at", { ascending: false })
			.limit(1)
			.maybeSingle();

		await supabase
			.from("inventory_transactions")
			.insert({
				location_id: locationId,
				franchise_id: franchiseId,
				reference_type: "ingredient",
				reference_id: locIngredient.location_ingredient_id,
				reference_name: ingredientName,
				transaction_type: "order_deduction",
				quantity_change: -d.gramsToDeduct,
				current_stock: newStock,
				order_id: orderId,
				component_id: d.componentId,
				component_name: d.componentName,
				confidence_score: sst?.confidence_score ?? null,
			});
	}

	// Batch-update location_ingredients with final stock per ingredient
	const ingredientIds = [...new Set(deductions.map((d) => d.ingredientId))];

	for (const ingredientId of ingredientIds) {
		const totalDelta = stockDeltas.get(ingredientId) ?? 0;
		if (totalDelta === 0) continue;

		const { data: locIngredient } = await supabase
			.from("location_ingredients")
			.select("location_ingredient_id, current_quantity")
			.eq("location_id", locationId)
			.eq("ingredient_id", ingredientId)
			.maybeSingle();

		if (!locIngredient) continue;

		await supabase
			.from("location_ingredients")
			.update({ current_quantity: (locIngredient.current_quantity ?? 0) + totalDelta })
			.eq("location_ingredient_id", locIngredient.location_ingredient_id);
	}

	console.log(
		`[INVENTORY] Deducted ${deductions.length} component-ingredient entries for order #${orderId}`,
	);
}
