import {
	Charge,
	Component,
	MenuItem,
	Order,
	OrderComponent,
} from "../interfaces";
import { calculateCharges } from "./priceUtils";

/**
 * Returns true if the order is a catering order by checking if any items have **is_catering** set to true.
 * @param order
 */
export function isCateringOrder(order: Order, items: MenuItem[]): boolean {
	// true if the cart contains any catering items
	const itemIds = order.items.map((item) => item.item_id);

	return items.some(
		(item) => itemIds.includes(item.base_item_id) && item.is_catering === true,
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
