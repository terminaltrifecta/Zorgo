// Play POS chime when a new ticket lands after boot. Skips orders already on the board at startup.

'use client';

import { useEffect, useRef } from 'react';
import type { Order } from '@zorgo/universal/interfaces';
import { playOrderChime } from './playOrderChime';

export function useOrderChime(orders: Order[], enabled: boolean) {
	const bootAt = useRef<number | null>(null);
	const seen = useRef<Set<number>>(new Set());

	useEffect(() => {
		if (!enabled) return;
		if (bootAt.current === null) bootAt.current = Date.now();

		for (const order of orders) {
			if (seen.current.has(order.order_id)) continue;
			seen.current.add(order.order_id);
			const placed = order.time_placed ? new Date(order.time_placed).getTime() : 0;
			if (placed > bootAt.current) playOrderChime();
		}
	}, [orders, enabled]);
}
