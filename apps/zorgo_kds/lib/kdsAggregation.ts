// Aggregation across all currently-visible tickets, minus lines the cook has individually
// checked off. Pure + deterministic — no React, no stores — so both prep panes (Items and
// Components) read from the same source of truth and shrink together as items get completed.

import type { Order, Component } from '@zorgo';
import type { ItemCompletionMap } from '@/lib/kdsComponents';
import { getAllowedComponents } from '@/lib/kdsComponents';

export interface AggregatedItem {
	itemId: number;
	name: string;
	quantity: number;
}

export interface AggregatedComponent {
	component: Component;
	quantity: number;
}

/** A line is on the board if it isn't removed and the cook hasn't checked it off. */
function isLineActive(order: Order, item: Order['items'][number], completed: ItemCompletionMap): boolean {
	if (item.status === 'removed' || item.order_item_id == null) return false;
	return !completed[order.order_id]?.[item.order_item_id];
}

/** Whole menu items owed right now, grouped by item_id and summed. "How many to make." */
export function aggregateOrderItems(orders: Order[], completed: ItemCompletionMap): AggregatedItem[] {
	const counts = new Map<number, AggregatedItem>();

	for (const order of orders) {
		for (const item of order.items) {
			if (!isLineActive(order, item, completed)) continue;
			const key = item.item_id;
			const existing = counts.get(key);
			if (existing) existing.quantity += item.quantity;
			else counts.set(key, { itemId: key, name: item.name, quantity: item.quantity });
		}
	}

	return Array.from(counts.values()).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Components owed right now (respecting the station's category filter). "What to pull."
 *
 * We count how many *dishes* on the board need each component — e.g. "Chicken ×6" = six dishes
 * use chicken — weighted by line quantity. We deliberately do NOT use servings_per_item: that
 * value is calibrated by inventory nudging (NNLS regression) and produces meaningless decimals
 * on the line (×7.34). A plain occurrence count is honest, integer, and actually usable; the
 * recipe rate stays where it belongs (deduction / prediction), not on the cook's screen.
 */
export function aggregateOrderComponents(
	orders: Order[],
	completed: ItemCompletionMap,
	includeCategoryIds: number[],
	excludeCategoryIds: number[],
	itemComponents: { item_id: number; component_id: number; servings_per_item: number }[],
	inventoryComponents: Component[],
): AggregatedComponent[] {
	const counts = new Map<number, AggregatedComponent>();

	for (const order of orders) {
		for (const item of order.items) {
			if (!isLineActive(order, item, completed)) continue;
			// getAllowedComponents gives the components present in this dish (+ category filter);
			// we tally presence × line quantity and ignore its nudged serving amount.
			const allowed = getAllowedComponents(
				item,
				includeCategoryIds,
				excludeCategoryIds,
				itemComponents,
				inventoryComponents,
			);
			for (const { component } of allowed) {
				const existing = counts.get(component.id);
				if (existing) existing.quantity += item.quantity;
				else counts.set(component.id, { component, quantity: item.quantity });
			}
		}
	}

	return Array.from(counts.values()).sort((a, b) =>
		a.component.name.localeCompare(b.component.name),
	);
}
