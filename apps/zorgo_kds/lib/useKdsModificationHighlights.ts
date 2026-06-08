// Detect POS edits from order.revision + item diff. KDS UI state — not OrderStore.

'use client';

import { useEffect, useRef, useState } from 'react';
import type { Order } from '@zorgo';

export interface OrderModificationHighlight {
	at: number;
	newItemIds: number[];
}

function snapshotOf(order: Order) {
	return {
		revision: order.revision ?? 0,
		itemIds: new Set(
			order.items.map((i) => i.order_item_id).filter((id): id is number => id != null),
		),
	};
}

export function useKdsModificationHighlights(
	orders: Order[],
): Record<number, OrderModificationHighlight> {
	const snapshots = useRef(new Map<number, ReturnType<typeof snapshotOf>>());
	const seeded = useRef(false);
	const [highlights, setHighlights] = useState<Record<number, OrderModificationHighlight>>({});

	useEffect(() => {
		if (!seeded.current) {
			for (const order of orders) {
				snapshots.current.set(order.order_id, snapshotOf(order));
			}
			seeded.current = true;
			return;
		}

		setHighlights((prev) => {
			let changed = false;
			const next = { ...prev };

			for (const order of orders) {
				const id = order.order_id;
				const prevSnap = snapshots.current.get(id);
				snapshots.current.set(id, snapshotOf(order));

				if (!prevSnap || (order.revision ?? 0) <= prevSnap.revision) continue;

				const newItemIds = order.items
					.filter(
						(i) =>
							i.order_item_id != null &&
							i.status !== 'removed' &&
							!prevSnap.itemIds.has(i.order_item_id!),
					)
					.map((i) => i.order_item_id!);

				next[id] = { at: Date.now(), newItemIds };
				changed = true;
			}

			const currentIds = new Set(orders.map((o) => o.order_id));
			for (const id of snapshots.current.keys()) {
				if (!currentIds.has(id)) snapshots.current.delete(id);
			}

			return changed ? next : prev;
		});
	}, [orders]);

	return highlights;
}
