// Distinct chime when an existing ticket is modified via POS (not a brand-new order).

'use client';

import { useEffect, useRef } from 'react';
import type { OrderModificationHighlight } from '@zorgo/universal/store/OrderStore';
import { playChangeMadeChime } from './playOrderChime';

export function useOrderModificationChime(
	orderModifications: Record<number, OrderModificationHighlight>,
	enabled: boolean,
) {
	const prev = useRef<Record<number, number>>({});

	useEffect(() => {
		if (!enabled) return;
		if (typeof window !== 'undefined' && localStorage.getItem('changeMadeChime') === 'false') {
			return;
		}

		for (const [idStr, { at }] of Object.entries(orderModifications)) {
			const id = Number(idStr);
			if (prev.current[id] === at) continue;
			playChangeMadeChime();
		}
		prev.current = Object.fromEntries(
			Object.entries(orderModifications).map(([id, { at }]) => [Number(id), at]),
		);
	}, [orderModifications, enabled]);
}
