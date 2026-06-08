import type { Order, OrderItem } from '@zorgo';
import type { ItemCompletionMap } from '@/lib/kdsComponents';
import type { OrderModificationHighlight } from '@/lib/useKdsModificationHighlights';

const selectionFingerprint = (item: OrderItem): string =>
	(item.selections ?? [])
		.flatMap((rule) =>
			(rule.selections ?? []).map(
				(sel) => `${rule.rule_id}:${sel.type}:${sel.id}:${sel.quantity}`,
			),
		)
		.sort()
		.join(',');

export const itemsFingerprint = (items: OrderItem[]): string =>
	(items ?? [])
		.map(
			(i) =>
				`${i.order_item_id ?? 'new'}:${i.status ?? ''}:${i.quantity}:${i.comments ?? ''}:${selectionFingerprint(i)}`,
		)
		.sort()
		.join('|');

export function isKitchenOrderModified(existing: Order, incoming: Order): boolean {
	return (
		(incoming.revision ?? 1) > (existing.revision ?? 1) ||
		itemsFingerprint(incoming.items) !== itemsFingerprint(existing.items)
	);
}

export function getNewItemIds(existing: Order, incoming: Order): number[] {
	const seen = new Set(
		(existing.items ?? [])
			.map((i) => i.order_item_id)
			.filter((id): id is number => id != null),
	);
	return (incoming.items ?? [])
		.filter(
			(i) =>
				i.status !== 'removed' &&
				i.order_item_id != null &&
				!seen.has(i.order_item_id),
		)
		.map((i) => i.order_item_id!);
}

export function snapshotOrder(order: Order): Order {
	return {
		...order,
		items: order.items.map((item) => ({ ...item })),
	};
}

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
