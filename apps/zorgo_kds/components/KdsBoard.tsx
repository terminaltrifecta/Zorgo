'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import { Settings } from 'lucide-react';
import OrderCard from '@/components/OrderCard';
import ComponentsSidebar from '@/components/ComponentsSidebar';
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
	const { itemsCompleted, toggleItemComplete } = useItemCompletion(orders, orderModifications, true);
	useOrderChime(orders, true);
	useOrderModificationChime(orderModifications, true);
	const [showToast, setShowToast] = useState(false);

	const handleRemoveOrder = (orderId: number) => {
		void bumpKitchenOrder(orderId);
		setShowToast(true);
		setTimeout(() => setShowToast(false), 2000);
	};

	const renderOrderCard = (order: Order, twoRowMode = false) => (
		<motion.div
			key={order.order_id}
			layout
			className={twoRowMode ? 'h-full shrink-0' : 'shrink-0'}
			{...CARD_MOTION}
		>
			<OrderCard
				itemsCompleted={itemsCompleted[order.order_id] ?? {}}
				toggleItemComplete={(orderItemId) => toggleItemComplete(order.order_id, orderItemId)}
				order={order}
				onRemove={handleRemoveOrder}
				twoRowMode={twoRowMode}
				isModified={!!orderModifications[order.order_id]}
				modificationAt={orderModifications[order.order_id]?.at}
				newItemIds={orderModifications[order.order_id]?.newItemIds}
			/>
		</motion.div>
	);

	return (
		<div className="h-screen flex bg-primaryBg text-white">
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

			<ComponentsSidebar
				orders={orders}
				completed={itemsCompleted}
				recentlyAddedNames={getRecentlyAddedItemNames(orders, orderModifications)}
			/>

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
