'use client';

import { Order } from '@zorgo/shared';
import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ruleNames, itemComponentNames } from '@/lib/mockRules';
import { Touchable } from 'react-native';

const orderTypeMap: Record<number, string> = {
  1: 'Dine In',
  2: 'Take Out',
  3: 'Delivery',
};

function getElapsedTime(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

function truncateName(name: string, maxChars: number = 30): string {
  return name.length > maxChars ? name.slice(0, maxChars) + '...' : name;
}

interface OrderCardProps {
  order: Order;
  onRemove: (orderId: number) => void;
  twoRowMode?: boolean;
  toggleItemComplete: (itemInd:number) => void;
}

export default function OrderCard({ order, toggleItemComplete, onRemove, twoRowMode = false }: OrderCardProps) {
  const [elapsed, setElapsed] = useState(getElapsedTime(order.time_placed!));
  const [isVibrating, setIsVibrating] = useState(false);
  const lastClickTime = useRef<number | null>(null);

  // updating color if overdue
  const minutesPast = parseInt(elapsed.split(":")[0]);
  const OVERDUE_MIN = 20;

  // tracking the state of items
  let temp = [];
  for(let i in order.items) temp.push(false);
  const [itemsCompleted, setItemsCompleted] = useState(temp);

  const toggleItem = (ind:number) => {
    let temp = [...itemsCompleted];
    temp[ind] = !temp[ind];
    setItemsCompleted(temp);
    toggleItemComplete(ind);
  }


  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(getElapsedTime(order.time_placed!));
    }, 1000);
    return () => clearInterval(interval);
  }, [order.time_placed]);

  const handleClick = () => {
    const now = Date.now();

    if (lastClickTime.current && now - lastClickTime.current <= 500) {
      // clicked again within 5 seconds, so mark the order as done
      onRemove(order.order_id);
      lastClickTime.current = null;
      setIsVibrating(false);
    } else {
      // first click, start shaking the card for 5 seconds
      setIsVibrating(true);
      lastClickTime.current = now;

      // stop shaking and reset the click timer after 5 seconds
      setTimeout(() => {
        if (lastClickTime.current === now) {
          setIsVibrating(false);
          lastClickTime.current = null;
        }
      }, 500);
    }
  };

  const fullName = `${order.customer.first_name} ${order.customer.last_name}`;

  return (
    <motion.div

      className={`bg-white rounded-[15px] shadow-lg overflow-hidden w-96 flex flex-col cursor-pointer ${
        twoRowMode ? 'h-full' : 'h-fit'
      }`}
      animate={
        isVibrating
          ? {
              x: [0, -1, 1, -1, 1, -1, 1, -1, 1, 0],
              y: [0, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0],
              rotate: [0, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, -0.5, 0.5, 0],
            }
          : {}
      }
      transition={
        isVibrating
          ? {
              duration: 0.60,
              repeat: Infinity,
              ease: 'easeInOut',
            }
          : {}
      }
    >
      {/* purple header showing customer name and timer */}
      <div onClick={handleClick} className={"text-white px-6 py-4 flex justify-between items-start shrink-0 " + (minutesPast < OVERDUE_MIN?"bg-purple-600":"bg-red-500")}>
        <div className="flex-1 pr-3">
          <h3 className="font-semibold text-lg leading-tight" title={fullName}>
            {truncateName(fullName, 24)}
          </h3>
          <p className="text-sm text-purple-100">{orderTypeMap[order.type_id]}</p>
        </div>
        <div className="text-right font-bold text-2xl whitespace-nowrap">
          {elapsed}
        </div>
      </div>

      {/* loop through all the items in the order and display them */}
      <div className={`px-6 py-4 space-y-4 overflow-y-auto flex-1 ${twoRowMode ? 'min-h-0' : ''}`}>
        {order.items.map((item, idx) => (
          <div key={idx} className={itemsCompleted[idx] ? "opacity-[.5]":""} onClick={() => {toggleItem(idx)}}>
            <div className="flex justify-between items-baseline gap-3 mb-2">
              <span className={"font-semibold text-lg text-gray-800 " + (itemsCompleted[idx] && "line-through")}>{item.name}</span>
              <span className="text-gray-500 text-base font-medium">{item.quantity}</span>
            </div>
            {item.notes && (
              <p className="text-base text-gray-600 italic mb-2 ml-1">
                {item.notes}
              </p>
            )}
            {item.selections && item.selections.length > 0 && (
              <div className="ml-2 space-y-1">
                {item.selections.map((ruleSelection) => {
                  const ruleName = ruleNames[ruleSelection.rule_id] || `Rule ${ruleSelection.rule_id}`;
                  const selectedItems = ruleSelection.selections
                    .map((sel) => itemComponentNames[sel.id] || `Item ${sel.id}`)
                    .join(', ');
                  return (
                    <p key={ruleSelection.rule_id} className="text-base text-gray-700">
                      {ruleName}: {selectedItems}
                    </p>
                  );
                })}
              </div>
            )}
            {(idx != order.items.length-1 && !itemsCompleted[idx]) && (<div className="w-[100%] h-[2px] bg-[rgb(0,0,0,0.1)] mt-4"></div>)}
            {(idx != order.items.length-1 && itemsCompleted[idx]) && (<div className="w-[100%] h-[2px] bg-[rgb(0,0,0,.2)] mt-4"></div>)}
          </div>
          
        ))}
      </div>
    </motion.div>
  );
}
