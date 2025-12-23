'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useRouter } from 'next/navigation';
import OrderCard from '@/components/OrderCard';
import ItemsSidebar from '@/components/ItemsSidebar';
import Clock from '@/components/Clock';
import { mockOrders } from '@/lib/mockOrders';
//import useOrderStore from '@zorgo/native/store/OrderStore';
import useOrderStore from '@zorgo/universal/store/OrderStore';

export default function Home() {
  const router = useRouter();
  const orders = useOrderStore((state) => state.orders);
  const completeOrder = useOrderStore((state) => state.completeOrder);
  
  const [showToast, setShowToast] = useState(false);
  const [twoRowLayout, setTwoRowLayout] = useState(false);


  // tracking which individual items are completed
  interface itemStateDict {
    [key: number]: boolean[];
  }
  const completedTemp:itemStateDict = {};
  for(let i of orders){
    const cur = [];
    for(let j of i.items) cur.push(false);
    completedTemp[i.order_id] = cur;
  }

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
    completeOrder(orderId);

    // play the little check mark sound
    const audio = new Audio('/static/Material design check mark with modern UI confirmation.wav');
    audio.play().catch(err => console.error('Error playing sound:', err));

    // show the "order complete" toast
    setShowToast(true);
    setTimeout(() => setShowToast(false), 2000);
  };

  return (
    <div className="h-screen flex bg-gray-200">
      {/* left side where the orders show up */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* clock and settings button at the top */}
        <div className="flex justify-between items-center p-6 pb-4">
          <Clock />
          <motion.button
            onClick={() => router.push('/settings')}
            className="w-14 h-14 bg-white rounded-2xl shadow-md flex items-center justify-center"
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 400, damping: 25 }}
          >
            <svg
              className="w-7 h-7 text-gray-700"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
          </motion.button>
        </div>

        {/* all the order cards go here */}
        {!twoRowLayout ? (
          // Single row layout (original)
          <div className="flex-1 overflow-x-auto px-6 pb-6">
            <div className="flex gap-3 h-full items-start">
              <AnimatePresence mode="popLayout">
                {orders.map((order) => (
                  <motion.div
                    key={order.order_id}
                    layout
                    initial={{ opacity: 0, scale: 0.9, x: -20 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    exit={{ opacity: 0, scale: 0.9, x: -20 }}
                    transition={{
                      duration: 0.15,
                      ease: [0.16, 1, 0.3, 1],
                      layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                    }}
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
              <div className="flex gap-3 h-full items-center">
                <AnimatePresence mode="popLayout">
                  {orders.filter((_, idx) => idx % 2 === 0).map((order) => (
                    <motion.div
                      key={order.order_id}
                      layout
                      initial={{ opacity: 0, scale: 0.9, y: -20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9, y: -20 }}
                      transition={{
                        duration: 0.15,
                        ease: [0.16, 1, 0.3, 1],
                        layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                      }}
                      className="h-full"
                    >
                      <OrderCard toggleItemComplete={(itemInd) => toggleItemComplete(order.order_id,itemInd)} order={order} onRemove={handleRemoveOrder} twoRowMode={true} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>

            {/* Bottom row */}
            <div className="flex-1 overflow-x-auto min-h-0">
              <div className="flex gap-3 h-full items-center">
                <AnimatePresence mode="popLayout">
                  {orders.filter((_, idx) => idx % 2 === 1).map((order) => (
                    <motion.div
                      key={order.order_id}
                      layout
                      initial={{ opacity: 0, scale: 0.9, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9, y: 20 }}
                      transition={{
                        duration: 0.15,
                        ease: [0.16, 1, 0.3, 1],
                        layout: { duration: 0.2, ease: [0.16, 1, 0.3, 1] }
                      }}
                      className="h-full"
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

      {showToast && (
        <div className="toast toast-center toast-bottom">
          <div className="bg-gray-700 text-white px-6 py-3 rounded-lg shadow-lg">
            <span className="text-center block">Order Complete</span>
          </div>
        </div>
      )}
    </div>
  );
}
