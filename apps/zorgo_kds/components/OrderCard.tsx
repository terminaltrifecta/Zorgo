// One ticket on the line. Reads schema-mapped Order: comments + group_name + selections[].name
// + components[] (already "No X" by OrderStore for removed bases). Double-tap header to bump.
//
// Aging: <10m fresh, 10-20m aging (amber), >=20m overdue (red). Surface mirrors ztech tokens.
// Bump: first header tap arms (fast wiggle + warm halo); second tap within window completes.

'use client';

import { Order } from '@zorgo';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const orderTypeMap: Record<number, string> = { 1: 'Dine In', 2: 'Take Out', 3: 'Delivery' };
const AGING_MIN = 10;
const OVERDUE_MIN = 20;

const BUMP_CONFIRM_MS = 2000;
const BUMP_COMPLETE_MS = 220;
const SHAKE_DEG = 1.5;
const SHAKE_DURATION_S = 0.07;
const CARD_EASE = [0.16, 1, 0.3, 1] as const;
/** Warm amber halo — "armed / pay attention", not "already done" (green) or "error" (red). */
const BUMP_HALO_CLASS =
  'absolute -inset-1.5 rounded-[1.05rem] bg-amber-200/[0.09] blur-md pointer-events-none';

function getElapsedTime(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toString().padStart(2, '0')}`;
}

function truncateName(name: string, maxChars = 24): string {
  return name.length > maxChars ? name.slice(0, maxChars) + '…' : name;
}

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

interface OrderCardProps {
  order: Order;
  onRemove: (orderId: number) => void;
  twoRowMode?: boolean;
  toggleItemComplete: (itemInd: number) => void;
}

/** Two-step header tap: arm → confirm within BUMP_CONFIRM_MS. */
function useBumpConfirm(onConfirm: () => void) {
  const [armed, setArmed] = useState(false);
  const [completing, setCompleting] = useState(false);
  const confirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearConfirmTimer = useCallback(() => {
    if (!confirmTimer.current) return;
    clearTimeout(confirmTimer.current);
    confirmTimer.current = null;
  }, []);

  const disarm = useCallback(() => {
    clearConfirmTimer();
    setArmed(false);
  }, [clearConfirmTimer]);

  useEffect(
    () => () => {
      clearConfirmTimer();
      if (completeTimer.current) clearTimeout(completeTimer.current);
    },
    [clearConfirmTimer],
  );

  const onHeaderTap = useCallback(() => {
    if (completing) return;

    if (armed) {
      clearConfirmTimer();
      setArmed(false);
      setCompleting(true);
      completeTimer.current = setTimeout(onConfirm, BUMP_COMPLETE_MS);
      return;
    }

    setArmed(true);
    confirmTimer.current = setTimeout(disarm, BUMP_CONFIRM_MS);
  }, [armed, completing, clearConfirmTimer, disarm, onConfirm]);

  return { armed, completing, disarm, onHeaderTap };
}

export default function OrderCard({ order, toggleItemComplete, onRemove, twoRowMode = false }: OrderCardProps) {
  const reduceMotion = useReducedMotion();
  const [elapsed, setElapsed] = useState(getElapsedTime(order.time_placed!));
  const bump = useBumpConfirm(() => onRemove(order.order_id));

  const minutesPast = parseInt(elapsed.split(':')[0]);
  const tier = ageTier(minutesPast);
  const visibleItems = (order.items || []).filter((it) => it.status !== 'removed');
  const wasRevised = (order.revision ?? 1) > 1 || visibleItems.some((it) => it.status === 'modified');
  const [itemsCompleted, setItemsCompleted] = useState<boolean[]>(visibleItems.map(() => false));

  const armed = bump.armed && !bump.completing;
  const wiggle = armed && !reduceMotion;

  const toggleItem = (ind: number) => {
    if (bump.armed) bump.disarm();
    setItemsCompleted((prev) => prev.map((v, i) => (i === ind ? !v : v)));
    toggleItemComplete(ind);
  };

  useEffect(() => {
    const interval = setInterval(() => setElapsed(getElapsedTime(order.time_placed!)), 1000);
    return () => clearInterval(interval);
  }, [order.time_placed]);

  const fullName = `${order.customer.first_name} ${order.customer.last_name}`;

  return (
    // Padding shell stays static so wiggle corners aren't clipped by the scroll row.
    <div className={`shrink-0 px-1 py-3 ${twoRowMode ? 'h-full flex flex-col min-h-0' : ''}`}>
      <motion.div
        layout={false}
        animate={
          bump.completing
            ? { scale: 0.92, opacity: 0, rotate: 0 }
            : wiggle
              ? { rotate: [-SHAKE_DEG, SHAKE_DEG] }
              : { rotate: 0, scale: 1, opacity: 1 }
        }
        transition={
          bump.completing
            ? { duration: BUMP_COMPLETE_MS / 1000, ease: CARD_EASE }
            : wiggle
              ? { rotate: { repeat: Infinity, repeatType: 'mirror', duration: SHAKE_DURATION_S, ease: 'easeInOut' } }
              : { duration: 0.15, ease: CARD_EASE }
        }
        className={`relative w-96 origin-center ${twoRowMode ? 'h-full flex flex-col min-h-0' : ''} ${bump.completing ? 'pointer-events-none' : ''}`}
      >
        {/* Soft halo behind the card — subtle armed state on primaryBg. */}
        <motion.div
          aria-hidden
          className={BUMP_HALO_CLASS}
          initial={false}
          animate={{ opacity: armed ? 1 : 0 }}
          transition={{ duration: 0.22, ease: CARD_EASE }}
        />

        <div
          className={`relative flex flex-col cursor-pointer rounded-2xl overflow-hidden border bg-lighterBg ${TIER_BORDER[tier]} ${twoRowMode ? 'h-full min-h-0' : 'h-fit'}`}
        >
          <div
            onClick={bump.onHeaderTap}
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
      </motion.div>
    </div>
  );
}
