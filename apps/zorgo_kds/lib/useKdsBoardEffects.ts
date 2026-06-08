'use client';

import type { Order } from '@zorgo';
import { useOrderChime } from '@/lib/useOrderChime';
import { useOrderModificationChime } from '@/lib/useOrderModificationChime';
import type { OrderModificationHighlight } from '@/lib/useKdsModificationHighlights';

/** Side effects for the live board: new-order chime + POS-edit chime. */
export function useKdsBoardEffects(
	orders: Order[],
	orderModifications: Record<number, OrderModificationHighlight>,
	enabled: boolean,
) {
	useOrderChime(orders, enabled);
	useOrderModificationChime(orderModifications, enabled);
}
