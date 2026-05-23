// One ticket on the line. Reads schema-mapped Order: comments + group_name + selections[].name
// + components[] (already "No X" by OrderStore for removed bases). Double-tap header to bump.
//
// Aging: <10m fresh, 10-20m aging (amber), >=20m overdue (red). Surface mirrors ztech tokens.

'use client';

import { Order } from '@zorgo';
import { useState, useEffect, useRef } from 'react';

const orderTypeMap: Record<number, string> = { 1: 'Dine In', 2: 'Take Out', 3: 'Delivery' };
const AGING_MIN = 10;
const OVERDUE_MIN = 20;
const CONFIRM_MS = 500;

function getElapsedTime(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function truncateName(name: string, maxChars = 24): string {
  return name.length > maxChars ? name.slice(0, maxChars) + '…' : name;
}

interface OrderCardProps {
  order: Order;
  onRemove: (orderId: number) => void;
  twoRowMode?: boolean;
  toggleItemComplete: (itemInd: number) => void;
}

// Three aging tiers, each shifting border + header tint only — keeps surface stable.
function ageTier(minutes: number): 'fresh' | 'aging' | 'overdue' {
  if (minutes >= OVERDUE_MIN) return 'overdue';
  if (minutes >= AGING_MIN) return 'aging';
  return 'fresh';
}

const TIER_BORDER: Record<ReturnType<typeof ageTier>, string> = {
  fresh: 'border-white/10',
  aging: 'border-amber-500/50',
  overdue: 'border-red-500/60',
};
const TIER_HEADER: Record<ReturnType<typeof ageTier>, string> = {
  fresh: 'bg-white/[0.04]',
  aging: 'bg-amber-500/15',
  overdue: 'bg-red-500/20',
};
const TIER_TIME: Record<ReturnType<typeof ageTier>, string> = {
  fresh: 'text-white',
  aging: 'text-amber-300',
  overdue: 'text-red-300',
};

export default function OrderCard({ order, toggleItemComplete, onRemove, twoRowMode = false }: OrderCardProps) {
  const [elapsed, setElapsed] = useState(getElapsedTime(order.time_placed!));
  const [confirming, setConfirming] = useState(false);
  const lastClickTime = useRef<number | null>(null);

  const minutesPast = parseInt(elapsed.split(':')[0]);
  const tier = ageTier(minutesPast);
  const visibleItems = (order.items || []).filter((it) => it.status !== 'removed');
  const wasRevised = (order.revision ?? 1) > 1 || visibleItems.some((it) => it.status === 'modified');
  const [itemsCompleted, setItemsCompleted] = useState<boolean[]>(visibleItems.map(() => false));

  const toggleItem = (ind: number) => {
    setItemsCompleted((prev) => prev.map((v, i) => (i === ind ? !v : v)));
    toggleItemComplete(ind);
  };

  useEffect(() => {
    const interval = setInterval(() => setElapsed(getElapsedTime(order.time_placed!)), 1000);
    return () => clearInterval(interval);
  }, [order.time_placed]);

  // Double-tap header within CONFIRM_MS bumps the order.
  const handleClick = () => {
    const now = Date.now();
    if (lastClickTime.current && now - lastClickTime.current <= CONFIRM_MS) {
      onRemove(order.order_id);
      lastClickTime.current = null;
      setConfirming(false);
    } else {
      setConfirming(true);
      lastClickTime.current = now;
      setTimeout(() => {
        if (lastClickTime.current === now) {
          setConfirming(false);
          lastClickTime.current = null;
        }
      }, CONFIRM_MS);
    }
  };

  const fullName = `${order.customer.first_name} ${order.customer.last_name}`;

  return (
    <div
      className={`bg-lighterBg rounded-2xl overflow-hidden w-96 flex flex-col cursor-pointer border ${TIER_BORDER[tier]} ${twoRowMode ? 'h-full' : 'h-fit'} ${confirming ? 'ring-2 ring-white/30' : ''}`}
    >
      <div
        onClick={handleClick}
        className={`px-5 py-4 flex justify-between items-start shrink-0 border-b border-white/5 ${TIER_HEADER[tier]}`}
      >
        <div className="flex-1 pr-3 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-lg leading-tight text-white truncate" title={fullName}>
              {truncateName(fullName)}
            </h3>
            {wasRevised && (
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] uppercase tracking-wider font-semibold text-white/80">
                Revised
              </span>
            )}
          </div>
          <p className="text-xs uppercase tracking-widest text-white/50 mt-1">
            {orderTypeMap[order.type_id]}
          </p>
        </div>
        <div className={`text-right font-bold text-2xl tabular-nums whitespace-nowrap ${TIER_TIME[tier]}`}>
          {elapsed}
        </div>
      </div>

      <div className={`px-5 py-4 space-y-4 overflow-y-auto flex-1 ${twoRowMode ? 'min-h-0' : ''}`}>
        {visibleItems.map((item, idx) => {
          const removed = (item.components || []).filter((c) => c.name?.startsWith('No '));
          const isLast = idx === visibleItems.length - 1;
          const done = itemsCompleted[idx];
          return (
            <div
              key={item.order_item_id ?? idx}
              className={`transition-opacity ${done ? 'opacity-40' : ''}`}
              onClick={() => toggleItem(idx)}
            >
              <div className="flex justify-between items-baseline gap-3 mb-1">
                <span className={`font-semibold text-lg text-white ${done ? 'line-through' : ''}`}>{item.name}</span>
                <span className="text-white/50 text-base font-medium tabular-nums">×{item.quantity}</span>
              </div>

              {item.comments && (
                <p className="text-sm text-white/60 italic mb-1 ml-1">{item.comments}</p>
              )}

              {(item.selections || []).map((rule) => (
                <p key={rule.rule_id} className="text-sm text-white/75 ml-2">
                  <span className="font-medium text-white/55">{rule.group_name || `Rule ${rule.rule_id}`}:</span>{' '}
                  {rule.selections.map((s) => s.name).join(', ')}
                </p>
              ))}

              {removed.map((c) => (
                <p key={`rm-${c.id}`} className="text-sm text-red-300/90 ml-2">{c.name}</p>
              ))}

              {!isLast && <div className="w-full h-px mt-4 bg-white/5" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
