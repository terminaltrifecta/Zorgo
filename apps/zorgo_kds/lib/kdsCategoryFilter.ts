import type { Order } from '@zorgo';

/** A category passes the station filter: include-list wins, else exclude-list, else all. */
function isCategoryAllowed(categoryId: number, includeIds: number[], excludeIds: number[]): boolean {
	if (includeIds.length > 0) return includeIds.includes(categoryId);
	if (excludeIds.length > 0) return !excludeIds.includes(categoryId);
	return true;
}

/** Keep only items whose category passes the filter; drop orders left with no items. */
export function filterOrdersByItemCategory(
	orders: Order[],
	includeIds: number[],
	excludeIds: number[],
): Order[] {
	if (includeIds.length === 0 && excludeIds.length === 0) return orders;

	const result: Order[] = [];
	for (const order of orders) {
		const items = order.items.filter((item) =>
			isCategoryAllowed(item.category_id, includeIds, excludeIds),
		);
		if (items.length > 0) result.push({ ...order, items });
	}
	return result;
}
