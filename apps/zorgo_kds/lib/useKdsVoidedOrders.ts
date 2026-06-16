// Detect orders voided out from under the cook. The POS void is a plain order_status -> CANCELLED
// (4) write (apps/zorgo_backend .../orders.ts "/:orderId/void"), and a direct DB status change looks
// identical. On the KDS that arrives via realtime; OrderStore keeps the cancelled row (status 4) for
// method_id === 3 tickets, so a previously-displayed ticket flipping to CANCELLED is our signal.
// The kitchen filter then hides it ("silently dropped") — we instead hold it in a "voided" map for
// VOID_DISPLAY_MS so the board can show a clear voided treatment first.
//
// IMPORTANT: all diffing happens in the effect BODY, not inside the setState updater. React
// StrictMode (Next's default in dev) double-invokes updaters; mutating the prevStatus/snapshot refs
// inside one makes the second pass miss the transition and drop the void. Keeping the updater pure
// avoids that. We snapshot each ticket while it's live so we can render it after the store drops it.

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Order } from '@zorgo';
import { ORDER_STORE_CONSTANTS } from '@zorgo/universal/constants';
import { snapshotOrder } from '@/lib/kdsOrderUtils';

/** How long a voided ticket lingers before auto-fading (longer than the 8s edit highlight). */
export const VOID_DISPLAY_MS = 20_000;

const { PREPARING, PAID, PARTIALLY_PAID, CANCELLED } = ORDER_STORE_CONSTANTS.ORDER_STATUS;
const KITCHEN_STATUSES = new Set([PREPARING, PAID, PARTIALLY_PAID]);

export interface VoidedOrder {
	at: number;
	/** Snapshot taken while the ticket was still live, so we can render it after the store drops it. */
	order: Order;
}

export function useKdsVoidedOrders(orders: Order[]): {
	voided: Record<number, VoidedOrder>;
	clearVoid: (orderId: number) => void;
} {
	const prevStatus = useRef(new Map<number, number>());
	const snapshots = useRef(new Map<number, Order>());
	const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
	const [voided, setVoided] = useState<Record<number, VoidedOrder>>({});
	// Mirror of `voided` readable synchronously inside the effect body (avoids a state dep).
	const voidedRef = useRef<Record<number, VoidedOrder>>({});
	voidedRef.current = voided;

	const clearVoid = useCallback((orderId: number) => {
		const timer = timers.current.get(orderId);
		if (timer) {
			clearTimeout(timer);
			timers.current.delete(orderId);
		}
		snapshots.current.delete(orderId);
		setVoided((prev) => {
			if (!prev[orderId]) return prev;
			const next = { ...prev };
			delete next[orderId];
			return next;
		});
	}, []);

	useEffect(
		() => () => {
			for (const timer of timers.current.values()) clearTimeout(timer);
			timers.current.clear();
		},
		[],
	);

	useEffect(() => {
		const additions: Record<number, VoidedOrder> = {};
		const removals: number[] = [];

		for (const order of orders) {
			const id = order.order_id;
			const before = prevStatus.current.get(id);
			prevStatus.current.set(id, order.order_status);

			// Snapshot while live so a void renders from real item data even after the store drops it.
			if (KITCHEN_STATUSES.has(order.order_status)) {
				snapshots.current.set(id, snapshotOrder(order));
			}

			// A previously-displayed kitchen ticket that just flipped to CANCELLED = a void.
			if (
				order.order_status === CANCELLED &&
				before != null &&
				KITCHEN_STATUSES.has(before) &&
				!voidedRef.current[id]
			) {
				additions[id] = { at: Date.now(), order: snapshots.current.get(id) ?? snapshotOrder(order) };
			}

			// Void reverted (server-side void failed and status restored): drop it.
			if (voidedRef.current[id] && KITCHEN_STATUSES.has(order.order_status)) {
				removals.push(id);
			}
		}

		// Forget tracking for orders gone from the list — but keep snapshots for live voids
		// (the cancelled row often vanishes from the store while we're still showing it).
		const present = new Set(orders.map((o) => o.order_id));
		for (const id of prevStatus.current.keys()) {
			if (!present.has(id)) prevStatus.current.delete(id);
		}
		for (const id of snapshots.current.keys()) {
			if (!present.has(id) && !voidedRef.current[id] && !additions[id]) snapshots.current.delete(id);
		}

		if (Object.keys(additions).length > 0 || removals.length > 0) {
			setVoided((prev) => {
				const next = { ...prev, ...additions };
				for (const id of removals) delete next[id];
				return next;
			});
		}

		for (const idStr of Object.keys(additions)) {
			const id = Number(idStr);
			const existing = timers.current.get(id);
			if (existing) clearTimeout(existing);
			timers.current.set(
				id,
				setTimeout(() => clearVoid(id), VOID_DISPLAY_MS),
			);
		}
		for (const id of removals) {
			const timer = timers.current.get(id);
			if (timer) {
				clearTimeout(timer);
				timers.current.delete(id);
			}
		}
	}, [orders, clearVoid]);

	return { voided, clearVoid };
}
