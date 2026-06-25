// Detect POS edits from order revision + item fingerprint diff. KDS UI state — not OrderStore.

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Order } from '@zorgo';
import { ORDER_STORE_CONSTANTS } from '@zorgo/universal/constants';
import {
	getNewItemIds,
	isKitchenOrderModified,
	snapshotOrder,
} from '@/lib/kdsOrderUtils';

export interface OrderModificationHighlight {
	at: number;
	newItemIds: number[];
}

export function useKdsModificationHighlights(
	orders: Order[],
): Record<number, OrderModificationHighlight> {
	const snapshots = useRef(new Map<number, Order>());
	const seeded = useRef(false);
	const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
	const [highlights, setHighlights] = useState<Record<number, OrderModificationHighlight>>({});

	const scheduleExpiry = useCallback((orderId: number) => {
		const existing = timers.current.get(orderId);
		if (existing) clearTimeout(existing);
		timers.current.set(
			orderId,
			setTimeout(() => {
				timers.current.delete(orderId);
				setHighlights((prev) => {
					if (!prev[orderId]) return prev;
					const next = { ...prev };
					delete next[orderId];
					return next;
				});
			}, ORDER_STORE_CONSTANTS.MODIFICATION_HIGHLIGHT_MS),
		);
	}, []);

	useEffect(
		() => () => {
			for (const timer of timers.current.values()) clearTimeout(timer);
			timers.current.clear();
		},
		[],
	);

	useEffect(() => {
		if (!seeded.current) {
			for (const order of orders) {
				snapshots.current.set(order.order_id, snapshotOrder(order));
			}
			seeded.current = true;
			return;
		}

		const touched = new Set<number>();

		setHighlights((prev) => {
			let changed = false;
			const next = { ...prev };

			for (const order of orders) {
				const id = order.order_id;
				const existing = snapshots.current.get(id);
				snapshots.current.set(id, snapshotOrder(order));

				if (!existing) {
					if ((order.revision ?? 1) > 1) {
						next[id] = {
							at: Date.now(),
							newItemIds: order.items
								.filter(
									(i) => i.status !== 'removed' && i.order_item_id != null,
								)
								.map((i) => i.order_item_id!),
						};
						touched.add(id);
						changed = true;
					}
					continue;
				}

				if (!isKitchenOrderModified(existing, order)) continue;

				next[id] = {
					at: Date.now(),
					newItemIds: getNewItemIds(existing, order),
				};
				touched.add(id);
				changed = true;
			}

			const currentIds = new Set(orders.map((o) => o.order_id));
			for (const id of snapshots.current.keys()) {
				if (!currentIds.has(id)) snapshots.current.delete(id);
			}

			return changed ? next : prev;
		});

		for (const orderId of touched) scheduleExpiry(orderId);
	}, [orders, scheduleExpiry]);

	return highlights;
}
