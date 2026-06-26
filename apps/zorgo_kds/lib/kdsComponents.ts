import type { Component, OrderItem } from '@zorgo';

/** order_id → order_item_id → done */
export type ItemCompletionMap = Record<number, Record<number, boolean>>;

/** A component required by an item, with its summed quantity for that line. */
export interface AllowedComponent {
	component: Component;
	quantity: number;
}

export function getAllowedComponents(
	item: OrderItem,
	itemComponents: { item_id: number; component_id: number; servings_per_item: number }[],
	inventoryComponents: Component[],
): AllowedComponent[] {
	if (item.status === 'removed' || item.order_item_id == null) return [];

	const componentMap = new Map<number, AllowedComponent>();

	const removedIds = new Set(
		(item.components || [])
			.filter((c) => c.quantity_servings === 0)
			.map((c) => c.id),
	);

	for (const row of itemComponents) {
		if (row.item_id !== item.item_id || removedIds.has(row.component_id)) continue;
		const meta = inventoryComponents.find((c) => c.id === row.component_id);
		if (!meta) continue;
		componentMap.set(row.component_id, {
			component: meta,
			quantity: row.servings_per_item || 1,
		});
	}

	for (const rule of item.selections || []) {
		for (const s of rule.selections) {
			if (s.type !== 'component') continue;
			const existing = componentMap.get(s.id);
			if (existing) {
				existing.quantity += s.quantity;
			} else {
				const meta = inventoryComponents.find((c) => c.id === s.id);
				componentMap.set(s.id, {
					component: meta ?? ({ id: s.id, name: s.name, component_type_id: 0 } as Component),
					quantity: s.quantity,
				});
			}
		}
	}

	const result: AllowedComponent[] = [];
	componentMap.forEach(({ component, quantity }) => {
		result.push({ component, quantity: quantity * item.quantity });
	});

	return result;
}
