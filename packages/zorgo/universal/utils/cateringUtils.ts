import { Category, Charge, Component, MenuItem, Order, OrderItem } from "../interfaces";

/**
 * Returns true if the order is a catering order by checking if any items have **is_catering** set to true.
 * @param order
 */
export function isCateringOrder(order: Order, categories: Category[]): boolean {
	const categoryMap = new Map<number, Category>();

	for (const category of categories) {
		categoryMap.set(category.category_id, category);
	}

	// true if the cart contains any catering items
	return order.items.some((item) => {
		const category = categoryMap.get(item.category_id);
		return category?.is_catering === true;
	});
}

export interface CateringOrderBreakdown {
	components: Component[]; // total amount serving for each component (but, we need a way to add display names here!)
	charge: Charge; // total, tax, tip, discount, etc
	comments: string
	promoCode: string;

	// catch-all for anything we want to add in the future
	metadata: any; 
}

export function getCateringOrderBreakdown(
	order: Order,
	units, // some map to bring each component to its display units?
): CateringOrderBreakdown {
	return {} as CateringOrderBreakdown;
}