'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import { Settings } from 'lucide-react';
import OrderCard from '@/components/OrderCard';
import ItemsSidebar from '@/components/ItemsSidebar';
import Clock from '@/components/Clock';
import Activation from '@/components/Activation';
import useOrderStore from '@zorgo/universal/store/OrderStore';
import { useKdsBoot } from '@/lib/useKdsBoot';
import { useOrderChime } from '@/lib/useOrderChime';

export default function Home() {
  const router = useRouter();
  const boot = useKdsBoot();
  const orders = useOrderStore((state) => state.orders);
  const kitchenComplete = useOrderStore((state) => state.kitchenComplete);
  useOrderChime(orders, boot.status === 'authenticated');
  const [showToast, setShowToast] = useState(false);
  const [twoRowLayout, setTwoRowLayout] = useState(false);


  // tracking which individual items are completed
  interface itemStateDict {
    [key: number]: boolean[];
  }
  const completedTemp: itemStateDict = {};
  for (const i of orders) completedTemp[i.order_id] = i.items.map(() => false);

  const [itemsCompleted, setItemsCompleted] = useState(completedTemp);
  const toggleItemComplete = (orderId:number, itemInd:number) =>{
    const temp = {...itemsCompleted};
    temp[orderId][itemInd] = !temp[orderId][itemInd];
    setItemsCompleted(temp);
  }

  // Load two-row layout setting from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('twoRowLayout');
    if (saved !== null) {
      setTwoRowLayout(saved === 'true');
    }

    // Poll for changes (in case settings are changed)
    const interval = setInterval(() => {
      const current = localStorage.getItem('twoRowLayout');
      if (current !== null && (current === 'true') !== twoRowLayout) {
        setTwoRowLayout(current === 'true');
      }
    }, 500);

    return () => clearInterval(interval);
  }, [twoRowLayout]);

  const handleRemoveOrder = (orderId: number) => {
    void kitchenComplete(orderId);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  if (boot.status === 'loading') {
    return <div className="h-screen flex items-center justify-center bg-primaryBg text-white/70">Loading…</div>;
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
                    <OrderCard toggleItemComplete={(itemInd) => toggleItemComplete(order.order_id,itemInd)} order={order} onRemove={handleRemoveOrder} />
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
                      <OrderCard toggleItemComplete={(itemInd) => toggleItemComplete(order.order_id,itemInd)} order={order} onRemove={handleRemoveOrder} twoRowMode={true} />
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
                      <OrderCard toggleItemComplete={(itemInd) => toggleItemComplete(order.order_id,itemInd)} order={order} onRemove={handleRemoveOrder} twoRowMode={true} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* right side showing what items are needed */}
      <ItemsSidebar orders={orders} completed={itemsCompleted}/>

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
