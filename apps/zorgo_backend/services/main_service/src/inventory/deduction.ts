import { supabase } from "../../lib/clients";
import { createBackendLog, inventory } from "@zorgo/backend/log";

const backendEvent = createBackendLog("main_service");

interface OrderItemRow {
	quantity: number;
	order_item_components?: Array<{
		component_id: number;
		quantity_servings: number | null;
		components?: { name: string | null } | null;
	}> | null;
}

interface ComponentTotal {
	name: string;
	totalServings: number;
}

/**
 * Deducts inventory for a fully paid order. Safe to call from any
 * payment-completion path; concurrent calls cannot double-deduct because the
 * claim is enforced atomically by Postgres via orders.inventory_deducted_at.
 */
export async function deductInventoryForCompletedOrder(orderId: number): Promise<void> {
	const { data: claimed } = await supabase
		.from("orders")
		.update({ inventory_deducted_at: new Date().toISOString() })
		.eq("order_id", orderId)
		.is("inventory_deducted_at", null)
		.select("order_id");
	if (!claimed?.length) return;

	const { data: order } = await supabase
		.from("orders")
		.select(`
			location_id,
			order_items(
				quantity,
				order_item_components(component_id, quantity_servings, components(name))
			)
		`)
		.eq("order_id", orderId)
		.maybeSingle();

	if (!order?.location_id) {
		await supabase
			.from("orders")
			.update({ inventory_deducted_at: null })
			.eq("order_id", orderId);
		return;
	}

	const { data: locationRow } = await supabase
		.from("locations")
		.select("franchise_id")
		.eq("location_id", order.location_id)
		.maybeSingle();
	if (!locationRow?.franchise_id) return;

	const componentServings = aggregateServings((order.order_items ?? []) as OrderItemRow[]);
	if (componentServings.size === 0) return;

	await applyDeductions(orderId, order.location_id, locationRow.franchise_id, componentServings);

	backendEvent.info(inventory.stock_changed, {
		franchiseId: locationRow.franchise_id,
		locationId: order.location_id,
	});
}

function aggregateServings(items: OrderItemRow[]): Map<number, ComponentTotal> {
	const totals = new Map<number, ComponentTotal>();

	for (const item of items) {
		const lines = item.order_item_components ?? [];
		for (const line of lines) {
			const servings = (line.quantity_servings ?? 0) * (item.quantity ?? 0);
			if (servings <= 0) continue;

			const existing = totals.get(line.component_id);
			if (existing) {
				existing.totalServings += servings;
				continue;
			}
			totals.set(line.component_id, {
				name: line.components?.name ?? `component_${line.component_id}`,
				totalServings: servings,
			});
		}
	}

	return totals;
}

async function applyDeductions(
	orderId: number,
	locationId: number,
	franchiseId: number,
	componentServings: Map<number, ComponentTotal>,
): Promise<void> {
	const componentIds = [...componentServings.keys()];

	const [componentsRes, mappingsRes, locComponentsRes, locIngredientsRes] = await Promise.all([
		supabase.from("components").select("id, prep_ahead").in("id", componentIds),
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
			.select(
				"location_ingredient_id, ingredient_id, current_quantity, ingredients(zorgo_ingredients(name))",
			)
			.eq("location_id", locationId),
	]);

	const prepAhead = new Map<number, boolean>();
	for (const c of componentsRes.data ?? []) prepAhead.set(c.id, c.prep_ahead ?? true);

	const mappings = new Map<number, Array<{ ingredientId: number; gramsPerServing: number }>>();
	for (const m of mappingsRes.data ?? []) {
		if (!m.grams_per_serving || m.grams_per_serving <= 0) continue;
		const arr = mappings.get(m.component_id) ?? [];
		arr.push({ ingredientId: m.ingredient_id, gramsPerServing: m.grams_per_serving });
		mappings.set(m.component_id, arr);
	}

	const locComponents = new Map<number, { locId: number; stock: number }>();
	for (const lc of locComponentsRes.data ?? []) {
		locComponents.set(lc.component_id, {
			locId: lc.location_component_id,
			stock: lc.current_quantity_grams ?? 0,
		});
	}

	const locIngredients = new Map<number, { locId: number; stock: number; name: string }>();
	for (const li of locIngredientsRes.data ?? []) {
		locIngredients.set(li.ingredient_id, {
			locId: li.location_ingredient_id,
			stock: li.current_quantity ?? 0,
			name: (li as any).ingredients?.zorgo_ingredients?.name ?? `ingredient_${li.ingredient_id}`,
		});
	}

	const componentDelta = new Map<number, number>();
	const ingredientDelta = new Map<number, number>();

	for (const [componentId, { name, totalServings }] of componentServings) {
		const recipe = mappings.get(componentId);
		if (!recipe?.length) continue;

		const gramsPerServing = recipe.reduce((s, r) => s + r.gramsPerServing, 0);
		const totalGrams = totalServings * gramsPerServing;
		const isPrepAhead = prepAhead.get(componentId) !== false;

		// Fresh-prep components have no real stock counter — their availability
		// is bounded by ingredient stock. Don't write a component-level audit row
		// or touch current_quantity_grams; flow straight through to ingredients.
		if (!isPrepAhead) {
			for (const r of recipe) {
				const grams = r.gramsPerServing * totalServings;
				ingredientDelta.set(r.ingredientId, (ingredientDelta.get(r.ingredientId) ?? 0) - grams);
			}
			continue;
		}

		const locComp = locComponents.get(componentId);
		if (!locComp) continue;

		const prior = componentDelta.get(componentId) ?? 0;
		const newStock = locComp.stock + prior - totalGrams;
		componentDelta.set(componentId, prior - totalGrams);

		await supabase.from("inventory_transactions").insert({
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
	}

	for (const [componentId, delta] of componentDelta) {
		if (delta === 0) continue;
		const locComp = locComponents.get(componentId);
		if (!locComp) continue;
		const { error } = await supabase
			.from("location_components")
			.update({ current_quantity_grams: locComp.stock + delta })
			.eq("location_component_id", locComp.locId);
		if (error) {
			throw new Error(
				`location_components update failed for component ${componentId}: ${error.message}`,
			);
		}
	}

	for (const [ingredientId, delta] of ingredientDelta) {
		const locIng = locIngredients.get(ingredientId);
		if (!locIng || delta === 0) continue;

		const newStock = locIng.stock + delta;

		await supabase.from("inventory_transactions").insert({
			location_id: locationId,
			franchise_id: franchiseId,
			reference_type: "ingredient",
			reference_id: locIng.locId,
			reference_name: locIng.name,
			transaction_type: "order_deduction",
			quantity_change: delta,
			current_stock: newStock,
			order_id: orderId,
		});

		const { error } = await supabase
			.from("location_ingredients")
			.update({ current_quantity: newStock })
			.eq("location_ingredient_id", locIng.locId);
		if (error) {
			throw new Error(
				`location_ingredients update failed for ingredient ${ingredientId}: ${error.message}`,
			);
		}
	}
}
