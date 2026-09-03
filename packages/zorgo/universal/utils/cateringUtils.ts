import { Ingredient, Order, OrderComponent } from "../interfaces";

export function isCateringOrder(
	order: Order,
	cateringBaseItemIds: number[],
): boolean {
	return order.items.some(
		(item) =>
			item.base_item_id && cateringBaseItemIds.includes(item.base_item_id),
	);
}

// A component's own name never says which item or add-on it came from — "Rice" alone
// doesn't say "Rice Pilaf Tray". Every row's name is prefixed by its parent (the owning
// item for a base/choice-group component, the add-on itself for an add-on's own recipe),
// collapsing to just the parent when the parent already *is* the ingredient (an add-on
// whose one-component recipe shares its own name, e.g. "Greek Salad Tray").
function withParent(parent: string, child: string): string {
	return parent.trim().toLowerCase() === child.trim().toLowerCase() ? parent : `${parent}: ${child}`;
}

/**
 * Returns a breakdown of the order components, aggregated by component id. Primarily used for catering descriptions.
 * @param order - The order to break down (**must** be populated with components)
 * @returns
 */
export function getOrderComponentBreakdown(order: Order): OrderComponent[] {
	const componentMap = order.items
		.filter((item) => item.status !== "removed")
		.flatMap((item): (OrderComponent & { itemScope: string })[] => {
			// Scopes every row to the order line that produced it, so two separate line
			// items of the same menu item (Casey's example: two "Gyro bar" lines) never
			// silently pool into one blended number, even though they'd print the same
			// parent name. Re-adding/duplicating the *same* line (same item_id) still pools,
			// same as before.
			const itemScope = String(item.item_id);

			const base = (item.components || []).map((component) => ({
				...component,
				name: withParent(item.name, component.name),
				itemScope,
				quantity_servings: component.quantity_servings * item.quantity,
			}));

			const fromSelections = (item.selections ?? []).flatMap((group) => {
				const componentSels = group.selections.filter(
					(sel) => sel.type === "component" && sel.status !== "removed" && sel.quantity > 0,
				);
				const componentCount = componentSels.length;
				return componentSels.map((sel) => ({
					id: sel.id,
					// Qualified by its group so a sauce picked as a pita-platter dip stays its
					// own row instead of merging into the same sauce picked as a bar spread.
					// group_name is the only handle we have on the owning item, and franchises
					// control its wording in item_rules.group_name.
					name: withParent(item.name, group.group_name ? `${sel.name} (${group.group_name})` : sel.name),
					rule_id: group.rule_id,
					itemScope,
					component_type_id: sel.component_type_id ?? 0,
					serving_weight: sel.serving_weight,
					measurement_type: sel.measurement_type,
					display_unit: sel.display_unit,
					// Every pick in a choice group splits that group's one per-guest allotment,
					// count-type included — 100 guests + 2 proteins is 50 servings each. For a
					// count pick serving_weight is "units per serving" (see
					// getComponentDisplayQuantity), so 50 servings still bills 200 falafel balls.
					quantity_servings: item.quantity / componentCount,
				}));
			});

			// An item-type selection (e.g. a whole "Rice Pilaf Tray" add-on) is its own
			// full pick, not a share of a pooled allotment — it carries its own recipe
			// and gets the full per-guest quantity, unlike the shared-pool division above.
			const fromItemSelections = (item.selections ?? []).flatMap((group) =>
				group.selections
					.filter((sel) => sel.type === "item" && sel.status !== "removed" && sel.quantity > 0)
					.flatMap((sel) =>
						(sel.components ?? []).map((component) => ({
							id: component.id,
							name: withParent(sel.name, component.name),
							itemScope,
							component_type_id: component.component_type_id,
							serving_weight: component.serving_weight,
							measurement_type: component.measurement_type,
							display_unit: component.display_unit,
							quantity_servings: component.quantity_servings * sel.quantity * item.quantity,
						})),
					),
			);

			return [...base, ...fromSelections, ...fromItemSelections];
		})
		// Keyed by component + choice group + originating line item: the same sauce in two
		// different groups stays two rows, and the same component pulled from two different
		// order lines (see itemScope above) stays two rows too — only a component repeated
		// within the *same* line (or line re-added under the same item_id) merges and pools.
		.reduce<Map<string, OrderComponent & { itemScope: string }>>((map, c) => {
			const key = `${c.id}:${c.rule_id ?? ""}:${c.itemScope}`;
			const existing = map.get(key);
			if (existing) {
				const existingTotal = (existing.serving_weight ?? 1) * existing.quantity_servings;
				const cTotal = (c.serving_weight ?? 1) * c.quantity_servings;
				existing.serving_weight = 1;
				existing.quantity_servings = existingTotal + cTotal;
			} else {
				map.set(key, { ...c });
			}
			return map;
		}, new Map());

	const breakdown = Array.from(componentMap.values()).map(({ itemScope: _itemScope, ...c }) => c);
	return breakdown;
}

/** Throws rather than emitting a relative URL — a silently-broken confirm link in a sent
 *  email is worse than a loud deploy-time failure. */
export function buildOrderUrl(baseUrl: string, orderId: number, token: string): string {
	if (!baseUrl) throw new Error("buildOrderUrl requires a non-empty baseUrl (is ZORGO_SITE_URL set?)");
	return `${baseUrl}/order/${orderId}?token=${encodeURIComponent(token)}`;
}

export function getComponentDisplayQuantity(
	component: OrderComponent,
	system: MeasurementSystem = "imperial",
): string {
	const hasValidServingWeight =
		typeof component.serving_weight === "number" &&
		component.serving_weight > 0;

	if (component.measurement_type === "weight" && hasValidServingWeight) {
		return formatOrderComponentWeight(component, system);
	} else {
		// serving_weight doubles as "physical units per serving" for count-type components
		// (e.g. 1 falafel serving = 2 balls); defaults to 1 when unset, same as before.
		const unitsPerServing = hasValidServingWeight ? component.serving_weight! : 1;
		const totalUnits = unitsPerServing * component.quantity_servings;
		return (
			parseFloat(totalUnits.toPrecision(10)) + " " + (component.display_unit || "units")
		);
	}
}

export type MeasurementSystem = "imperial" | "metric";

const GRAMS_PER_OUNCE = 28.349523125;
const OUNCES_PER_POUND = 16;
const GRAMS_PER_KILOGRAM = 1000;

/** Formats an order component's total serving weight for display. */
function formatOrderComponentWeight(
	component: OrderComponent,
	system: MeasurementSystem = "imperial",
): string {
	const totalGrams =
		(component.serving_weight ?? 0) * component.quantity_servings;

	if (totalGrams <= 0) {
		return system === "metric" ? "0 g" : "0 oz";
	}

	return system === "metric"
		? formatMetricWeight(totalGrams)
		: formatImperialWeight(totalGrams);
}

function formatImperialWeight(totalOunces: number): string {
	totalOunces = parseFloat(totalOunces.toFixed(2));
	const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ""));

	if (totalOunces < OUNCES_PER_POUND) {
		return `${fmt(totalOunces)} oz`;
	}

	let pounds = Math.floor(totalOunces / OUNCES_PER_POUND);
	let ounces = totalOunces - pounds * OUNCES_PER_POUND;

	if (ounces >= OUNCES_PER_POUND) {
		pounds += 1;
		ounces = 0;
	}

	return ounces === 0
		? `${fmt(pounds)} lb`
		: `${fmt(pounds)} lb ${fmt(ounces)} oz`;
}

function formatMetricWeight(grams: number): string {
	if (grams < GRAMS_PER_KILOGRAM) {
		return `${grams.toFixed(2)} g`;
	}

	let kilograms = Math.floor(grams / GRAMS_PER_KILOGRAM);
	let remainingGrams = grams - kilograms * GRAMS_PER_KILOGRAM;

	if (remainingGrams >= GRAMS_PER_KILOGRAM) {
		kilograms += 1;
		remainingGrams = 0;
	}

	return remainingGrams === 0
		? `${kilograms.toFixed(2)} kg`
		: `${kilograms.toFixed(2)} kg ${remainingGrams.toFixed(2)} g`;
}
