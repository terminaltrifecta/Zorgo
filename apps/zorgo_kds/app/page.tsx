'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import { Settings } from 'lucide-react';
import OrderCard from '@/components/OrderCard';
import ComponentsSidebar, { type ItemCompletionMap } from '@/components/ComponentsSidebar';
import type { Order } from '@zorgo';
import Clock from '@/components/Clock';
import Activation from '@/components/Activation';
import useOrderStore, { type OrderModificationHighlight } from '@zorgo/universal/store/OrderStore';
import { useKdsOrders } from '@zorgo/universal/hooks/useKDSOrders';
import { useKdsBootContext } from '@/lib/KdsBootContext';
import { useOrderChime } from '@/lib/useOrderChime';
import { useOrderModificationChime } from '@/lib/useOrderModificationChime';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';

export default function Home() {
  const router = useRouter();
  const boot = useKdsBootContext();
  const orders = useKdsOrders();
  const orderModifications = useOrderStore((state) => state.orderModifications);
  const kitchenComplete = useOrderStore((state) => state.kitchenComplete);
  const settings = useKdsDeviceSettings();
  const twoRowLayout = settings.display.twoRowLayout;
  const chimeEnabled = boot.status === 'authenticated';
  useOrderChime(orders, chimeEnabled);
  useOrderModificationChime(orderModifications, chimeEnabled);
  const [showToast, setShowToast] = useState(false);
  const [itemsCompleted, setItemsCompleted] = useState<ItemCompletionMap>({});
  const prevModificationAt = useRef<Record<number, number>>({});

  // Re-sync completion keys when orders change (new/removed line items after POS edit).
  useEffect(() => {
    setItemsCompleted((prev) => {
      const next = syncCompletionMap(orders, prev);
      if (JSON.stringify(prev) === JSON.stringify(next)) return prev;
      return next;
    });
  }, [orders]);

  // POS edit: reset cook ticks for that ticket so sidebar + card stay aligned.
  useEffect(() => {
    setItemsCompleted((prev) => {
      let next: ItemCompletionMap | null = null;
      for (const [idStr, { at }] of Object.entries(orderModifications)) {
        const orderId = Number(idStr);
        if (prevModificationAt.current[orderId] === at) continue;
        prevModificationAt.current[orderId] = at;
        const order = orders.find((o) => o.order_id === orderId);
        if (!order) continue;
        if (!next) next = { ...prev };
        next[orderId] = {};
        for (const item of order.items) {
          if (item.status === 'removed' || item.order_item_id == null) continue;
          next[orderId][item.order_item_id] = false;
        }
      }
      return next ?? prev;
    });
  }, [orderModifications, orders]);

  const toggleItemComplete = (orderId: number, orderItemId: number) => {
    setItemsCompleted((prev) => ({
      ...prev,
      [orderId]: {
        ...prev[orderId],
        [orderItemId]: !prev[orderId]?.[orderItemId],
      },
    }));
  };

  const handleRemoveOrder = (orderId: number) => {
    void kitchenComplete(orderId);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  if (boot.status === 'loading') {
    return <div className="h-screen flex items-center justify-center bg-primaryBg text-white/70">Loading…</div>;
  }
  if (boot.status === 'signed_out') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-primaryBg p-8">
        <div className="bg-lighterBg border border-white/10 rounded-2xl p-10 max-w-md w-full text-center">
          <h1 className="text-2xl font-semibold mb-2 text-white">Signed out</h1>
          <p className="text-white/60 mb-8">This display is paired but not connected. Reconnect or open settings.</p>
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => void boot.forceReauth()}
              disabled={boot.reauthPending}
              className="px-5 py-3 rounded-xl bg-white text-primaryBg font-semibold hover:bg-white/90 transition-colors disabled:opacity-50"
            >
              {boot.reauthPending ? 'Reconnecting…' : 'Force re-auth'}
            </button>
            <button
              type="button"
              onClick={() => router.push('/settings')}
              className="px-5 py-3 rounded-xl border border-white/10 text-white/85 font-medium hover:border-white/30 transition-colors"
            >
              Settings
            </button>
          </div>
          {boot.error ? <p className="text-red-400 text-sm mt-4">{boot.error}</p> : null}
        </div>
      </div>
    );
  }
  if (boot.status === 'activation_required' || boot.status === 'error') {
    return <Activation activation={boot.activation} error={boot.error} onStart={boot.startActivation} />;
  }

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

        {/* all the order cards go here */}
        {!twoRowLayout ? (
          // Single row layout (original)
          <div className="flex-1 overflow-x-auto px-6 pb-6">
            <div className="flex gap-3 h-full items-start py-2">
              <AnimatePresence mode="popLayout">
                {orders.map((order) => (
                  <motion.div
                    key={order.order_id}
                    layout
                    className="shrink-0"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1], layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } }}
                  >
                    <OrderCard
                      toggleItemComplete={(orderItemId) => toggleItemComplete(order.order_id, orderItemId)}
                      order={order}
                      onRemove={handleRemoveOrder}
                      modifiedAt={orderModifications[order.order_id]?.at}
                      newItemIds={orderModifications[order.order_id]?.newItemIds}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>
        ) : (
          // Two row layout
          <div className="flex-1 flex flex-col gap-3 px-6 pb-6 min-h-0">
            {/* Top row */}
            <div className="flex-1 overflow-x-auto min-h-0">
              <div className="flex gap-3 h-full items-center py-2">
                <AnimatePresence mode="popLayout">
                  {orders.filter((_, idx) => idx % 2 === 0).map((order) => (
                    <motion.div
                      key={order.order_id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1], layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } }}
                      className="h-full shrink-0"
                    >
                      <OrderCard
                        toggleItemComplete={(orderItemId) => toggleItemComplete(order.order_id, orderItemId)}
                        order={order}
                        onRemove={handleRemoveOrder}
                        twoRowMode={true}
                        modifiedAt={orderModifications[order.order_id]?.at}
                        newItemIds={orderModifications[order.order_id]?.newItemIds}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* Bottom row */}
            <div className="flex-1 overflow-x-auto min-h-0">
              <div className="flex gap-3 h-full items-center py-2">
                <AnimatePresence mode="popLayout">
                  {orders.filter((_, idx) => idx % 2 === 1).map((order) => (
                    <motion.div
                      key={order.order_id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 8 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1], layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] } }}
                      className="h-full shrink-0"
                    >
                      <OrderCard
                        toggleItemComplete={(orderItemId) => toggleItemComplete(order.order_id, orderItemId)}
                        order={order}
                        onRemove={handleRemoveOrder}
                        twoRowMode={true}
                        modifiedAt={orderModifications[order.order_id]?.at}
                        newItemIds={orderModifications[order.order_id]?.newItemIds}
                      />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* right side showing what components are needed */}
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

function syncCompletionMap(orders: Order[], prev: ItemCompletionMap): ItemCompletionMap {
  const next: ItemCompletionMap = {};
  for (const order of orders) {
    next[order.order_id] = {};
    for (const item of order.items) {
      if (item.status === 'removed' || item.order_item_id == null) continue;
      next[order.order_id][item.order_item_id] =
        prev[order.order_id]?.[item.order_item_id] ?? false;
    }
  }
  return next;
}

function getRecentlyAddedItemNames(
  orders: Order[],
  modifications: Record<number, OrderModificationHighlight>,
): Set<string> {
  const names = new Set<string>();
  for (const order of orders) {
    const mod = modifications[order.order_id];
    if (!mod?.newItemIds.length) continue;
    const newIds = new Set(mod.newItemIds);
    for (const item of order.items) {
      if (item.order_item_id != null && newIds.has(item.order_item_id) && item.name) {
        names.add(item.name);
      }
    }
  }
  return names;
}
