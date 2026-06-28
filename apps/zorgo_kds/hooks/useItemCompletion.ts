'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Order } from '@zorgo';
import type { ItemCompletionMap } from '@/lib/kdsComponents';
import { syncCompletionMap } from '@/lib/kdsOrderUtils';
import type { OrderModificationHighlight } from '@/hooks/useKdsModificationHighlights';
import { useNewOrderModifications } from '@/hooks/useNewOrderModifications';

/** Local cook checklist per line item. Resets when POS edits a ticket. */
export function useItemCompletion(
	orders: Order[],
	orderModifications: Record<number, OrderModificationHighlight>,
	enabled: boolean,
) {
	const [itemsCompleted, setItemsCompleted] = useState<ItemCompletionMap>({});

	useEffect(() => {
		setItemsCompleted((prev) => {
			const next = syncCompletionMap(orders, prev);
			if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
			return next;
		});
	}, [orders]);

	const resetOrderCompletion = useCallback(
		(orderId: number) => {
			setItemsCompleted((prev) => {
				const order = orders.find((o) => o.order_id === orderId);
				if (!order) return prev;
				const orderCompletion: Record<number, boolean> = {};
				for (const item of order.items) {
					if (item.status === 'removed' || item.order_item_id == null) continue;
					orderCompletion[item.order_item_id] = false;
				}
				return { ...prev, [orderId]: orderCompletion };
			});
		},
		[orders],
	);

	useNewOrderModifications(orderModifications, enabled, resetOrderCompletion);

	const toggleItemComplete = useCallback((orderId: number, orderItemId: number) => {
		setItemsCompleted((prev) => ({
			...prev,
			[orderId]: {
				...prev[orderId],
				[orderItemId]: !prev[orderId]?.[orderItemId],
			},
		}));
	}, []);

	return { itemsCompleted, toggleItemComplete };
}
