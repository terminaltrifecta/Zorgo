// Distinct chime when an existing ticket is modified via POS (not a brand-new order).

'use client';

import { useCallback } from 'react';
import type { OrderModificationHighlight } from '@/hooks/useKdsModificationHighlights';
import { playChangeMadeChime } from '@/lib/playOrderChime';
import { useNewOrderModifications } from './useNewOrderModifications';

export function useOrderModificationChime(
	orderModifications: Record<number, OrderModificationHighlight>,
	enabled: boolean,
) {
	const onNew = useCallback((_orderId: number, _at: number) => {
		playChangeMadeChime();
	}, []);

	useNewOrderModifications(orderModifications, enabled, onNew);
}
