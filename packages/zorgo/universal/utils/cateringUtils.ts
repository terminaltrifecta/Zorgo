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

/**
 * Returns a breakdown of the order components, aggregated by component id. Primarily used for catering descriptions.
 * @param order - The order to break down (**must** be populated with components)
 * @returns
 */
export function getOrderComponentBreakdown(order: Order): OrderComponent[] {
	const componentMap = order.items
		.filter((item) => item.status !== "removed")
		.flatMap((item) => {
			const base = (item.components || []).map((component) => ({
				...component,
				quantity_servings: component.quantity_servings * item.quantity,
			}));

			const fromSelections = (item.selections ?? []).flatMap((group) => {
				const componentSels = group.selections.filter(
					(sel) => sel.type === "component" && sel.status !== "removed" && sel.quantity > 0,
				);
				const componentCount = componentSels.length;
				return componentSels.map((sel) => ({
					id: sel.id,
					name: sel.name,
					component_type_id: sel.component_type_id ?? 0,
					serving_weight: sel.serving_weight,
					measurement_type: sel.measurement_type,
					display_unit: sel.display_unit,
					quantity_servings: sel.serving_weight != null
						? item.quantity / componentCount
						: sel.quantity * (item.quantity / componentCount),
				}));
			});

			return [...base, ...fromSelections];
		})
		.reduce<Map<number, OrderComponent>>((map, c) => {
			const existing = map.get(c.id);
			if (existing) {
				const existingTotal = (existing.serving_weight ?? 1) * existing.quantity_servings;
				const cTotal = (c.serving_weight ?? 1) * c.quantity_servings;
				existing.serving_weight = 1;
				existing.quantity_servings = existingTotal + cTotal;
			} else {
				map.set(c.id, { ...c });
			}
			return map;
		}, new Map());

	const breakdown = Array.from(componentMap.values());
	return breakdown;
}

export function buildCateringConfirmUrl(
	baseUrl: string,
	token: string,
): string {
	return `${baseUrl}/catering/confirm?token=${encodeURIComponent(token)}`;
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
		return (
			roundToDecimals(component.quantity_servings) + " " + (component.display_unit || "units")
		);
	}
}

/**
 * Rounds to a fixed number of decimal places (default 2), eliminating binary
 * floating-point tail noise (e.g. 5.49999999945 -> 5.5) that a significant-figure
 * guard like `toPrecision` can miss. `toPrecision` rounds relative to the first
 * significant digit, so a value that's off in its 10th+ decimal place (as produced
 * by chained division/multiplication, e.g. computeQuantityServings in orderUtils.ts
 * dividing a total by headcount and cateringUtils multiplying it back) can still
 * read as "not exactly N" after a 10-sig-fig round. Rounding relative to the
 * decimal point instead reliably snaps values close to a "nice" number.
 */
function roundToDecimals(value: number, decimals = 2): number {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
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
