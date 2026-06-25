// Fires onNew when orderModifications gains a new/changed highlight. Skips the first
// enabled run so existing highlights at boot/login do not trigger side effects.

'use client';

import { useEffect, useRef } from 'react';
import type { OrderModificationHighlight } from '@/hooks/useKdsModificationHighlights';

export function useNewOrderModifications(
	orderModifications: Record<number, OrderModificationHighlight>,
	enabled: boolean,
	onNew: (orderId: number, at: number) => void,
) {
	const prev = useRef<Record<number, number>>({});
	const seeded = useRef(false);

	useEffect(() => {
		if (!enabled) {
			seeded.current = false;
			return;
		}

		const isFirstRun = !seeded.current;
		seeded.current = true;

		for (const [idStr, { at }] of Object.entries(orderModifications)) {
			const id = Number(idStr);
			if (prev.current[id] === at) continue;
			prev.current[id] = at;
			if (!isFirstRun) onNew(id, at);
		}
	}, [orderModifications, enabled, onNew]);
}
