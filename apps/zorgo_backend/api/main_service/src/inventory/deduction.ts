import { supabase } from "../../lib/clients";
import type { OrderItem } from "@zorgo/universal";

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

	const componentServings = new Map<number, { name: string; totalServings: number }>();

	for (const item of items) {
		if (!item.components?.length) continue;

		for (const comp of item.components) {
			if (!comp.quantity_servings || comp.quantity_servings <= 0) continue;

			const servings = comp.quantity_servings * item.quantity;
			const existing = componentServings.get(comp.id);

			if (existing) {
				existing.totalServings += servings;
			} else {
				componentServings.set(comp.id, {
					name: comp.name || `component_${comp.id}`,
					totalServings: servings,
				});
			}
		}
	}

	if (componentServings.size === 0) return;

	const componentIds = [...componentServings.keys()];

	const [componentsRes, mappingsRes, locComponentsRes, locIngredientsRes] = await Promise.all([
		supabase
			.from("components")
			.select("id, prep_ahead")
			.in("id", componentIds),
		supabase
			.from("component_ingredients")
			.select("component_id, ingredient_id, grams_per_serving")
			.in("component_id", componentIds),
		supabase
			.from("location_components")
			.select("location_component_id, component_id, current_quantity_grams")
			.eq("location_id", locationId)
			.in("component_id", componentIds),
		supabase
			.from("location_ingredients")
			.select("location_ingredient_id, ingredient_id, current_quantity, ingredients(zorgo_ingredient_id, zorgo_ingredients(name))")
			.eq("location_id", locationId),
	]);

	const prepAheadMap = new Map<number, boolean>();
	for (const c of componentsRes.data || []) {
		prepAheadMap.set(c.id, c.prep_ahead ?? true);
	}

	const mappingsByComponent = new Map<number, { ingredientId: number; gramsPerServing: number }[]>();
	for (const m of mappingsRes.data || []) {
		if (!m.grams_per_serving || m.grams_per_serving <= 0) continue;
		const arr = mappingsByComponent.get(m.component_id);
		if (arr) {
			arr.push({ ingredientId: m.ingredient_id, gramsPerServing: m.grams_per_serving });
		} else {
			mappingsByComponent.set(m.component_id, [{ ingredientId: m.ingredient_id, gramsPerServing: m.grams_per_serving }]);
		}
	}

	const locComponentMap = new Map<number, { locId: number; currentStock: number }>();
	for (const lc of locComponentsRes.data || []) {
		locComponentMap.set(lc.component_id, {
			locId: lc.location_component_id,
			currentStock: lc.current_quantity_grams ?? 0,
		});
	}

	const locIngredientMap = new Map<number, { locId: number; currentStock: number; name: string }>();
	for (const li of locIngredientsRes.data || []) {
		const name = (li as any).ingredients?.zorgo_ingredients?.name || `ingredient_${li.ingredient_id}`;
		locIngredientMap.set(li.ingredient_id, {
			locId: li.location_ingredient_id,
			currentStock: li.current_quantity ?? 0,
			name,
		});
	}

	const componentDeltas = new Map<number, number>();
	let componentRowCount = 0;

	for (const [componentId, { name, totalServings }] of componentServings) {
		const mappings = mappingsByComponent.get(componentId);
		if (!mappings?.length) continue;

		const gramsPerServing = mappings.reduce((sum, m) => sum + m.gramsPerServing, 0);
		const totalGrams = totalServings * gramsPerServing;

		const locComp = locComponentMap.get(componentId);
		if (!locComp) {
			console.warn(`[INVENTORY] No location_components row for component ${componentId} at location ${locationId}`);
			continue;
		}

		const priorDelta = componentDeltas.get(componentId) ?? 0;
		const newStock = locComp.currentStock + priorDelta - totalGrams;
		componentDeltas.set(componentId, priorDelta - totalGrams);

		await supabase
			.from("inventory_transactions")
			.insert({
				location_id: locationId,
				franchise_id: franchiseId,
				reference_type: "component",
				reference_id: locComp.locId,
				reference_name: name,
				transaction_type: "order_deduction",
				quantity_change: -totalGrams,
				current_stock: newStock,
				order_id: orderId,
			});

		componentRowCount++;
	}

	for (const [componentId, delta] of componentDeltas) {
		if (delta === 0) continue;
		const locComp = locComponentMap.get(componentId);
		if (!locComp) continue;

		await supabase
			.from("location_components")
			.update({ current_quantity_grams: locComp.currentStock + delta })
			.eq("location_component_id", locComp.locId);
	}

	const ingredientGrams = new Map<number, number>();

	for (const [componentId, { totalServings }] of componentServings) {
		if (prepAheadMap.get(componentId) !== false) continue;

		const mappings = mappingsByComponent.get(componentId);
		if (!mappings?.length) continue;

		for (const m of mappings) {
			const grams = m.gramsPerServing * totalServings;
			ingredientGrams.set(m.ingredientId, (ingredientGrams.get(m.ingredientId) ?? 0) + grams);
		}
	}

	const ingredientDeltas = new Map<number, number>();
	let ingredientRowCount = 0;

	for (const [ingredientId, totalGrams] of ingredientGrams) {
		const locIng = locIngredientMap.get(ingredientId);
		if (!locIng) {
			console.warn(`[INVENTORY] No location_ingredients row for ingredient ${ingredientId} at location ${locationId}`);
			continue;
		}

		const priorDelta = ingredientDeltas.get(ingredientId) ?? 0;
		const newStock = locIng.currentStock + priorDelta - totalGrams;
		ingredientDeltas.set(ingredientId, priorDelta - totalGrams);

		await supabase
			.from("inventory_transactions")
			.insert({
				location_id: locationId,
				franchise_id: franchiseId,
				reference_type: "ingredient",
				reference_id: locIng.locId,
				reference_name: locIng.name,
				transaction_type: "order_deduction",
				quantity_change: -totalGrams,
				current_stock: newStock,
				order_id: orderId,
			});

		ingredientRowCount++;
	}

	for (const [ingredientId, delta] of ingredientDeltas) {
		if (delta === 0) continue;
		const locIng = locIngredientMap.get(ingredientId);
		if (!locIng) continue;

		await supabase
			.from("location_ingredients")
			.update({ current_quantity: locIng.currentStock + delta })
			.eq("location_ingredient_id", locIng.locId);
	}

	console.log(
		`[INVENTORY] Deducted ${componentRowCount} components, ${ingredientRowCount} ingredients for order #${orderId}`,
	);
}
