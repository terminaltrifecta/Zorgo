import { supabase } from "../../lib/clients";
import type { OrderItem } from "@zorgo/universal";

interface DeductionEntry {
	ingredientId: number;
	ingredientName: string;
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

				const gramsToDeduct = mapping.grams_per_serving * comp.quantity_servings * item.quantity;

				deductions.push({
					ingredientId: mapping.ingredient_id,
					ingredientName: comp.name || `component_${comp.id}`,
					gramsToDeduct,
					componentId: comp.id,
					componentName: comp.name || `component_${comp.id}`,
				});
			}
		}
	}

	if (!deductions.length) return;

	// Aggregate deductions per ingredient (multiple items might use the same ingredient)
	const aggregated = new Map<number, { totalGrams: number; sources: string[] }>();

	for (const d of deductions) {
		const existing = aggregated.get(d.ingredientId);
		if (existing) {
			existing.totalGrams += d.gramsToDeduct;
			existing.sources.push(`${d.componentName}(${d.gramsToDeduct}g)`);
		} else {
			aggregated.set(d.ingredientId, {
				totalGrams: d.gramsToDeduct,
				sources: [`${d.componentName}(${d.gramsToDeduct}g)`],
			});
		}
	}

	for (const [ingredientId, { totalGrams, sources }] of aggregated) {
		const { data: locIngredient } = await supabase
			.from("location_ingredients")
			.select("location_ingredient_id, current_quantity, ingredient_id, ingredients(zorgo_ingredient_id, zorgo_ingredients(name))")
			.eq("location_id", locationId)
			.eq("ingredient_id", ingredientId)
			.maybeSingle();

		if (!locIngredient) continue;

		const ingredientName =
			(locIngredient as any).ingredients?.zorgo_ingredients?.name || `ingredient_${ingredientId}`;

		const newStock = (locIngredient.current_quantity ?? 0) - totalGrams;

		const { error: txError } = await supabase
			.from("inventory_transactions")
			.insert({
				location_id: locationId,
				franchise_id: franchiseId,
				reference_type: "ingredient",
				reference_id: locIngredient.location_ingredient_id,
				reference_name: ingredientName,
				transaction_type: "order_deduction",
				quantity_change: -totalGrams,
				current_stock: newStock,
				order_id: orderId,
				notes: `Order #${orderId}: ${sources.join(", ")}`,
			});

		if (txError) {
			console.error(`[INVENTORY] Failed to write deduction for ingredient ${ingredientId}:`, txError);
			continue;
		}

		await supabase
			.from("location_ingredients")
			.update({ current_quantity: newStock })
			.eq("location_ingredient_id", locIngredient.location_ingredient_id);
	}

	console.log(
		`[INVENTORY] Deducted ${aggregated.size} ingredients for order #${orderId}`,
	);
}
