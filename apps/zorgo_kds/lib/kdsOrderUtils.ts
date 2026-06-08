import type { Order } from '@zorgo';
import type { ItemCompletionMap } from '@/lib/kdsComponents';
import type { OrderModificationHighlight } from '@/lib/useKdsModificationHighlights';

export function syncCompletionMap(orders: Order[], prev: ItemCompletionMap): ItemCompletionMap {
	const next: ItemCompletionMap = {};
	for (const order of orders) {
		next[order.order_id] = {};
		for (const item of order.items) {
			if (item.status === 'removed' || item.order_item_id == null) continue;
			next[order.order_id][item.order_item_id] =
				prev[order.order_id]?.[item.order_item_id] ?? false;
		}
	}
	return next;
}

export function getRecentlyAddedItemNames(
	orders: Order[],
	modifications: Record<number, OrderModificationHighlight>,
): Set<string> {
	const names = new Set<string>();
	for (const order of orders) {
		const mod = modifications[order.order_id];
		if (!mod?.newItemIds.length) continue;
		const newIds = new Set(mod.newItemIds);
		for (const item of order.items) {
			if (item.order_item_id != null && newIds.has(item.order_item_id) && item.name) {
				names.add(item.name);
			}
		}
	}
	return names;
}
