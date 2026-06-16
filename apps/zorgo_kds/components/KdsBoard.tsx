'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import { setHapticsEnabled } from '@zorgo/universal/utils/haptics';
import OrderCard from '@/components/OrderCard';
import ItemsPane from '@/components/ItemsPane';
import type { Order } from '@zorgo';
import { useKdsOrders } from '@zorgo/universal/hooks/useKDSOrders';
import useOrderStore from '@zorgo/universal/store/OrderStore';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import { useKdsModificationHighlights } from '@/lib/useKdsModificationHighlights';
import { useKdsVoidedOrders } from '@/lib/useKdsVoidedOrders';
import { useOrderChime } from '@/lib/useOrderChime';
import { useOrderModificationChime } from '@/lib/useOrderModificationChime';
import { useItemCompletion } from '@/lib/useItemCompletion';
import { getRecentlyAddedItemNames } from '@/lib/kdsOrderUtils';
import { bumpKitchenOrder } from '@/lib/kdsBumpOrder';
import { setupAudioUnlock } from '@/lib/playOrderChime';
import { CARD_ENTRANCE, CARD_EASE } from '@/lib/kdsMotion';

export default function KdsBoard() {
	const router = useRouter();
	const orders = useKdsOrders();
	const allOrders = useOrderStore((s) => s.orders);
	const { voided, clearVoid } = useKdsVoidedOrders(allOrders);
	const orderModifications = useKdsModificationHighlights(orders);
	const settings = useKdsDeviceSettings();
	const twoRowLayout = settings.display.twoRowLayout;
	const hapticsEnabled = settings.haptics.enabled;

	useEffect(() => setHapticsEnabled(hapticsEnabled), [hapticsEnabled]);
	useEffect(() => setupAudioUnlock(), []);
	const { itemsCompleted, toggleItemComplete } = useItemCompletion(orders, orderModifications, true);
	useOrderChime(orders, true);
	useOrderModificationChime(orderModifications, true);
	const recentlyAddedNames = getRecentlyAddedItemNames(orders, orderModifications);

	// Cards to render = live kitchen tickets plus any voided ones still in their grace window
	// (rendered from the void snapshot, since the store may have dropped/moved the cancelled row).
	// Sorted by order_id so a ticket keeps a stable slot instead of jumping when it's voided.
	const liveOrderIds = new Set(orders.map((o) => o.order_id));
	const voidedCards = Object.values(voided)
		.map((v) => v.order)
		.filter((o) => !liveOrderIds.has(o.order_id));
	const displayOrders = [...orders, ...voidedCards].sort((a, b) => a.order_id - b.order_id);

	const [showToast, setShowToast] = useState(false);

	// The single spotlit ticket — either a live arm or a fresh void announce. Drives the dim
	// backdrop + z-elevation.
	const [focusedOrderId, setFocusedOrderId] = useState<number | null>(null);
	const focusedRef = useRef<{ id: number; disarm: () => void } | null>(null);

	const handleRemoveOrder = (orderId: number) => {
		void bumpKitchenOrder(orderId);
		setShowToast(true);
		setTimeout(() => setShowToast(false), 2000);
	};

	const handleActiveChange = useCallback((orderId: number, active: boolean, disarm?: () => void) => {
		if (active) {
			// Only one ticket may be spotlit: cancel any other before taking over.
			if (focusedRef.current && focusedRef.current.id !== orderId) focusedRef.current.disarm();
			focusedRef.current = disarm ? { id: orderId, disarm } : null;
			setFocusedOrderId(orderId);
		} else if (focusedRef.current?.id === orderId) {
			focusedRef.current = null;
			setFocusedOrderId((prev) => (prev === orderId ? null : prev));
		}
	}, []);

	const handleBackdropTap = useCallback(() => focusedRef.current?.disarm(), []);

	const renderOrderCard = (order: Order, twoRowMode = false, index = 0) => {
		// In two-row mode the grid fills top→bottom then left→right, so even indices
		// land in the top row and odd in the bottom row. A subtle 6px nudge keeps the
		// 1.06× armed scale fully visible.
		const nudgeY = twoRowMode ? (index % 2 === 0 ? 10 : -10) : 0;
		return (
		<motion.div
			key={order.order_id}
			layout
			className={`h-full shrink-0 ${
				focusedOrderId === order.order_id ? 'relative z-30' : ''
			}`}
			{...CARD_ENTRANCE}
		>
			<OrderCard
				itemsCompleted={itemsCompleted[order.order_id] ?? {}}
				toggleItemComplete={(orderItemId) => toggleItemComplete(order.order_id, orderItemId)}
				order={order}
				onRemove={handleRemoveOrder}
				onActiveChange={handleActiveChange}
				voidedAt={voided[order.order_id]?.at}
				onClearVoid={clearVoid}
				twoRowMode={twoRowMode}
				isModified={!!orderModifications[order.order_id]}
				modificationAt={orderModifications[order.order_id]?.at}
				newItemIds={orderModifications[order.order_id]?.newItemIds}
				armedNudgeY={nudgeY}
			/>
		</motion.div>
		);
	};

	return (
		<div className="relative h-screen flex bg-primaryBg text-white overflow-hidden">
			{/* Spotlight backdrop for an armed or just-voided ticket. */}
			<AnimatePresence>
				{focusedOrderId !== null && (
					<motion.div
						key="focus-scrim"
						onClick={handleBackdropTap}
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.25, ease: CARD_EASE }}
						className="absolute inset-0 z-20 bg-black/40 cursor-pointer"
					/>
				)}
			</AnimatePresence>

			<div className="flex-1 min-w-0 min-h-0 flex flex-col pl-3 pr-0 py-2 overflow-hidden">
				<div className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden">
					{twoRowLayout ? (
						<div className="grid grid-rows-2 grid-flow-col auto-cols-max gap-3 h-full">
							<AnimatePresence mode="popLayout">
								{displayOrders.map((order, idx) => renderOrderCard(order, true, idx))}
							</AnimatePresence>
						</div>
					) : (
						<div className="flex gap-3 h-full items-stretch">
							<AnimatePresence mode="popLayout">
								{displayOrders.map((order) => renderOrderCard(order))}
							</AnimatePresence>
						</div>
					)}
				</div>
			</div>

			<div className="w-[23%] shrink-0 min-h-0">
				<ItemsPane
					orders={orders}
					completed={itemsCompleted}
					recentlyAddedNames={recentlyAddedNames}
					onSettings={() => router.push('/settings')}
				/>
			</div>

			<AnimatePresence>
				{showToast && (
					<motion.div
						initial={{ opacity: 0, y: 20 }}
						animate={{ opacity: 1, y: 0 }}
						exit={{ opacity: 0, y: 20 }}
						transition={{ duration: 0.2 }}
						className="fixed left-1/2 -translate-x-1/2 bottom-6 z-50"
					>
						<div className="bg-lighterBg border border-white/10 text-white px-6 py-3 rounded-xl shadow-2xl">
							Order Complete
						</div>
					</motion.div>
				)}
			</AnimatePresence>
		</div>
	);
}
