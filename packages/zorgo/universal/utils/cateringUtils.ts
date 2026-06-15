import {
	Charge,
	Component,
	MenuItem,
	Order,
	OrderComponent,
} from "../interfaces";

/**
 * Returns true if the order is a catering order by checking if any items have **is_catering** set to true.
 * @param order
 */
export function isCateringOrder(order: Order, items: MenuItem[]): boolean {
	// true if the cart contains any catering items
	const itemIds = order.items.map((item) => item.item_id);
	console.log("all item ids", itemIds)

	const cateringItems = items.filter(item => item.is_catering === true)
	console.log("catering items", cateringItems)

	return cateringItems.some(
		(item) => itemIds.includes(item.base_item_id),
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
		.flatMap((item) =>
			(item.components || []).map((component) => ({
				...component,
				quantity_servings: component.quantity_servings * item.quantity,
			})),
		)
		.reduce<Map<number, OrderComponent>>((map, component) => {
			const existing = map.get(component.id);

			if (existing) {
				existing.quantity_servings += component.quantity_servings;
			} else {
				map.set(component.id, { ...component });
			}
			return map;
		}, new Map());

	return Array.from(componentMap.values());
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
	if (component.measurement_type === "weight") {
		return formatOrderComponentWeight(component, system);
	} else {
		return (
			component.quantity_servings + " " + (component.display_unit || "units")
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

function formatImperialWeight(grams: number): string {
	const totalOunces = grams / GRAMS_PER_OUNCE;

	if (totalOunces < OUNCES_PER_POUND) {
		return `${totalOunces} oz`;
	}

	let pounds = Math.floor(totalOunces / OUNCES_PER_POUND);
	let ounces = totalOunces - pounds * OUNCES_PER_POUND;

	if (ounces >= OUNCES_PER_POUND) {
		pounds += 1;
		ounces = 0;
	}

	return ounces === 0 ? `${pounds} lb` : `${pounds} lb ${ounces} oz`;
}

function formatMetricWeight(grams: number): string {
	const totalGrams = grams;

	if (totalGrams < GRAMS_PER_KILOGRAM) {
		return `${totalGrams} g`;
	}

	let kilograms = Math.floor(totalGrams / GRAMS_PER_KILOGRAM);
	let remainingGrams = totalGrams - kilograms * GRAMS_PER_KILOGRAM;

	if (remainingGrams >= GRAMS_PER_KILOGRAM) {
		kilograms += 1;
		remainingGrams = 0;
	}

	return remainingGrams === 0
		? `${kilograms} kg`
		: `${kilograms} kg ${remainingGrams} g`;
}
