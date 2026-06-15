'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import { Settings } from 'lucide-react';
import { setHapticsEnabled } from '@zorgo/universal/utils/haptics';
import OrderCard from '@/components/OrderCard';
import ItemsPane from '@/components/ItemsPane';
import ComponentsPane from '@/components/ComponentsPane';
import Clock from '@/components/Clock';
import type { Order } from '@zorgo';
import { useKdsOrders } from '@zorgo/universal/hooks/useKDSOrders';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import { useKdsModificationHighlights } from '@/lib/useKdsModificationHighlights';
import { useOrderChime } from '@/lib/useOrderChime';
import { useOrderModificationChime } from '@/lib/useOrderModificationChime';
import { useItemCompletion } from '@/lib/useItemCompletion';
import { getRecentlyAddedItemNames } from '@/lib/kdsOrderUtils';
import { bumpKitchenOrder } from '@/lib/kdsBumpOrder';
import { setupAudioUnlock } from '@/lib/playOrderChime';

const CARD_MOTION = {
	initial: { opacity: 0, y: 8 },
	animate: { opacity: 1, y: 0 },
	exit: { opacity: 0, y: 8 },
	transition: {
		duration: 0.18,
		ease: [0.16, 1, 0.3, 1] as const,
		layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] as const },
	},
};

export default function KdsBoard() {
	const router = useRouter();
	const orders = useKdsOrders();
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
	const [showToast, setShowToast] = useState(false);
	const [armedOrderId, setArmedOrderId] = useState<number | null>(null);
	// Disarm handle for whichever ticket is currently armed, so the backdrop can cancel it.
	const armedRef = useRef<{ id: number; disarm: () => void } | null>(null);

	const handleRemoveOrder = (orderId: number) => {
		void bumpKitchenOrder(orderId);
		setShowToast(true);
		setTimeout(() => setShowToast(false), 2000);
	};

	const handleActiveChange = useCallback((orderId: number, active: boolean, disarm?: () => void) => {
		if (active) {
			// Only one ticket may be armed: cancel any other before taking over.
			if (armedRef.current && armedRef.current.id !== orderId) armedRef.current.disarm();
			armedRef.current = disarm ? { id: orderId, disarm } : null;
			setArmedOrderId(orderId);
		} else if (armedRef.current?.id === orderId) {
			armedRef.current = null;
			setArmedOrderId((prev) => (prev === orderId ? null : prev));
		}
	}, []);

	const handleBackdropTap = useCallback(() => armedRef.current?.disarm(), []);

	const renderOrderCard = (order: Order, twoRowMode = false) => (
		<motion.div
			key={order.order_id}
			layout
			className={`${twoRowMode ? 'h-full shrink-0' : 'shrink-0'} ${
				armedOrderId === order.order_id ? 'relative z-30' : ''
			}`}
			{...CARD_MOTION}
		>
			<OrderCard
				itemsCompleted={itemsCompleted[order.order_id] ?? {}}
				toggleItemComplete={(orderItemId) => toggleItemComplete(order.order_id, orderItemId)}
				order={order}
				onRemove={handleRemoveOrder}
				onActiveChange={handleActiveChange}
				twoRowMode={twoRowMode}
				isModified={!!orderModifications[order.order_id]}
				modificationAt={orderModifications[order.order_id]?.at}
				newItemIds={orderModifications[order.order_id]?.newItemIds}
			/>
		</motion.div>
	);

	return (
		<div className="relative h-screen flex bg-primaryBg text-white">
			<AnimatePresence>
				{armedOrderId !== null && (
					<motion.div
						key="arm-scrim"
						onClick={handleBackdropTap}
						initial={{ opacity: 0 }}
						animate={{ opacity: 1 }}
						exit={{ opacity: 0 }}
						transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
						className="absolute inset-0 z-20 bg-black/40 cursor-pointer"
					/>
				)}
			</AnimatePresence>

			<div className="flex-1 flex flex-col min-w-0">
				<div className="flex justify-between items-center p-6 pb-4">
					<Clock />
					<button
						type="button"
						onClick={() => router.push('/settings')}
						className="w-12 h-12 rounded-xl bg-lighterBg border border-white/10 hover:border-white/30 flex items-center justify-center transition-colors"
						aria-label="Settings"
					>
						<Settings className="w-5 h-5 text-white/80" />
					</button>
				</div>

				{!twoRowLayout ? (
					<div className="flex-1 overflow-x-auto px-6 pb-6">
						<div className="flex gap-3 h-full items-start py-2">
							<AnimatePresence mode="popLayout">
								{orders.map((order) => renderOrderCard(order))}
							</AnimatePresence>
						</div>
					</div>
				) : (
					<div className="flex-1 flex flex-col gap-3 px-6 pb-6 min-h-0">
						<div className="flex-1 overflow-x-auto min-h-0">
							<div className="flex gap-3 h-full items-center py-2">
								<AnimatePresence mode="popLayout">
									{orders.filter((_, idx) => idx % 2 === 0).map((order) => renderOrderCard(order, true))}
								</AnimatePresence>
							</div>
						</div>
						<div className="flex-1 overflow-x-auto min-h-0">
							<div className="flex gap-3 h-full items-center py-2">
								<AnimatePresence mode="popLayout">
									{orders.filter((_, idx) => idx % 2 === 1).map((order) => renderOrderCard(order, true))}
								</AnimatePresence>
							</div>
						</div>
					</div>
				)}
			</div>

			<div className="w-1/3 shrink-0 flex">
				<ItemsPane
					orders={orders}
					completed={itemsCompleted}
					recentlyAddedNames={recentlyAddedNames}
				/>
				<ComponentsPane
					orders={orders}
					completed={itemsCompleted}
					recentlyAddedNames={recentlyAddedNames}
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
