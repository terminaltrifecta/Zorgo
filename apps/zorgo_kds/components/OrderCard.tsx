// One ticket on the line. Reads schema-mapped Order: comments + group_name + selections[].name
// + components[] (already "No X" by OrderStore for removed bases). Double-tap header to bump.
//
// Aging: <10m fresh, 10–20m cool slate, >=20m red overdue. Card surface stays lighterBg.
// Bump: first header tap arms (fast wiggle + warm halo); second tap within window completes.
// POS edits (~8s): dashed overlay ring on top of age border — temporary, all tiers. New lines: white rail.

'use client';

import type { Order } from '@zorgo';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import { haptics } from '@zorgo/universal/utils/haptics';
import { getAllowedComponents, getComponentColorStyles } from '@/lib/kdsComponents';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';

const orderTypeMap: Record<number, string> = { 1: 'Dine In', 2: 'Take Out', 3: 'Delivery' };
const AGING_MIN = 10;
const OVERDUE_MIN = 20;

const BUMP_CONFIRM_MS = 4000;
const BUMP_COMPLETE_MS = 300;
const ARMED_SCALE = 1.06;
const COMPLETE_SCALE = 0.25;
const ARMED_GROW_S = 0.22;
// Continuous rotation wiggle while the ticket is armed — runs through the grow and the whole
// time the card stays enlarged (not a one-shot burst). Small amplitude + fast period = a steady
// low buzz. SHAKE_DEG = how far it rocks each way, SHAKE_DURATION_S = how fast each swing.
const SHAKE_DEG = 0.2;
const SHAKE_DURATION_S = 0.1;
const CARD_EASE = [0.16, 1, 0.3, 1] as const;
const BUMP_HALO_CLASS =
  'absolute -inset-2 rounded-[1.15rem] bg-emerald-400/20 blur-lg pointer-events-none';
const REMOVED_LINE = 'text-red-300/75 line-through';
const REMOVED_QTY = 'text-red-300/55 line-through';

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
  aging: 'border-slate-500/45',
  overdue: 'border-red-500/60',
};
const TIER_HEADER: Record<ReturnType<typeof ageTier>, string> = {
  fresh: 'bg-white/[0.04]',
  aging: 'bg-slate-500/10',
  overdue: 'bg-red-500/20',
};
const TIER_TIME: Record<ReturnType<typeof ageTier>, string> = {
  fresh: 'text-white',
  aging: 'text-slate-400',
  overdue: 'text-red-300',
};

interface OrderCardProps {
  order: Order;
  onRemove: (orderId: number) => void;
  twoRowMode?: boolean;
  itemsCompleted: Record<number, boolean>;
  toggleItemComplete: (orderItemId: number) => void;
  isModified?: boolean;
  modificationAt?: number;
  newItemIds?: number[];
  /** Reports when this ticket is mid-bump (armed or completing) so the board can spotlight it.
   *  Passes a disarm handle while active so the board's backdrop can cancel the arm. */
  onActiveChange?: (orderId: number, active: boolean, disarm?: () => void) => void;
}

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
      haptics.success(); // satisfying confirm as the card shrinks away
      completeTimer.current = setTimeout(onConfirm, BUMP_COMPLETE_MS);
      return;
    }
    setArmed(true);
    haptics.impact('light'); // subtle, quick tap as the card grows + arms
    confirmTimer.current = setTimeout(disarm, BUMP_CONFIRM_MS);
  }, [armed, completing, clearConfirmTimer, disarm, onConfirm]);

  return { armed, completing, disarm, onHeaderTap };
}

export default function OrderCard({
  order,
  toggleItemComplete,
  itemsCompleted,
  onRemove,
  twoRowMode = false,
  isModified = false,
  modificationAt,
  newItemIds = [],
  onActiveChange,
}: OrderCardProps) {
  const reduceMotion = useReducedMotion();
  const [elapsed, setElapsed] = useState(getElapsedTime(order.time_placed!));
  const bump = useBumpConfirm(() => onRemove(order.order_id));

  const bumpActive = bump.armed || bump.completing;
  useEffect(() => {
    onActiveChange?.(order.order_id, bumpActive, bump.disarm);
    return () => {
      if (bumpActive) onActiveChange?.(order.order_id, false);
    };
  }, [bumpActive, order.order_id, onActiveChange, bump.disarm]);
  const newItemIdSet = new Set(newItemIds);
  const settings = useKdsDeviceSettings();
  const filter = settings.categoryFilter;
  const includeCategoryIds = filter?.includeCategoryIds ?? [];
  const excludeCategoryIds = filter?.excludeCategoryIds ?? [];
  
  const inventoryComponents = useInventoryStore((state) => state.components);
  const itemComponents = useInventoryStore((state) => state.itemComponents);

  const minutesPast = parseInt(elapsed.split(':')[0]);
  const tier = ageTier(minutesPast);
  const allItems = order.items || [];

  const armed = bump.armed && !bump.completing;
  const shake = armed && !reduceMotion;

  const toggleItem = (orderItemId: number | undefined, isRemoved: boolean) => {
    if (isRemoved || orderItemId == null) return;
    if (bump.armed) bump.disarm();
    haptics.selection(); // light tick when checking an item off
    toggleItemComplete(orderItemId);
  };

  useEffect(() => {
    const interval = setInterval(() => setElapsed(getElapsedTime(order.time_placed!)), 1000);
    return () => clearInterval(interval);
  }, [order.time_placed]);

  const fullName = `${order.customer.first_name} ${order.customer.last_name}`;

  return (
    <div className={`shrink-0 px-1 py-3 ${twoRowMode ? 'h-full flex flex-col min-h-0' : ''}`}>
      <motion.div
        layout={false}
        animate={
          bump.completing
            ? { scale: COMPLETE_SCALE, opacity: 0, rotate: 0 }
            : armed
              ? { scale: ARMED_SCALE, opacity: 1, rotate: shake ? [-SHAKE_DEG, SHAKE_DEG] : 0 }
              : { scale: 1, opacity: 1, rotate: 0 }
        }
        transition={
          bump.completing
            ? { duration: BUMP_COMPLETE_MS / 1000, ease: CARD_EASE }
            : armed
              ? {
                  scale: { duration: ARMED_GROW_S, ease: CARD_EASE },
                  rotate: { repeat: Infinity, repeatType: 'mirror', duration: SHAKE_DURATION_S, ease: 'easeInOut' },
                }
              : { duration: 0.18, ease: CARD_EASE }
        }
        className={`relative w-96 origin-center ${twoRowMode ? 'h-full flex flex-col min-h-0' : ''} ${bump.completing ? 'pointer-events-none' : ''}`}
      >
        <motion.div
          aria-hidden
          className={BUMP_HALO_CLASS}
          initial={false}
          animate={{ opacity: armed || bump.completing ? 1 : 0 }}
          transition={{ duration: 0.22, ease: CARD_EASE }}
        />

        <div className="relative">
          <motion.div
            key={isModified ? modificationAt : 'idle'}
            initial={isModified && !reduceMotion ? { opacity: 0.92 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, ease: CARD_EASE }}
            className={`relative flex flex-col cursor-pointer rounded-2xl overflow-hidden border bg-lighterBg ${twoRowMode ? 'h-full min-h-0' : 'h-fit'} ${TIER_BORDER[tier]}`}
          >
            <div
              onClick={bump.onHeaderTap}
              className={`px-5 py-4 flex justify-between items-start shrink-0 border-b border-white/5 ${TIER_HEADER[tier]}`}
            >
              <div className="flex-1 pr-3 min-w-0">
                <h3 className="font-semibold text-lg leading-tight text-white truncate" title={fullName}>
                  {truncateName(fullName)}
                </h3>
                <p className="text-xs uppercase tracking-widest text-white/50 mt-1">
                  {orderTypeMap[order.type_id]}
                </p>
              </div>
              <div className={`text-right font-bold text-2xl tabular-nums whitespace-nowrap ${TIER_TIME[tier]}`}>
                {elapsed}
              </div>
            </div>

            <div className={`px-5 py-4 space-y-4 overflow-y-auto flex-1 ${twoRowMode ? 'min-h-0' : ''}`}>
               {allItems.map((item, idx) => {
                const noComponents = (item.components || []).filter((c) => c.name?.startsWith('No '));
                const isLast = idx === allItems.length - 1;
                const isRemoved = item.status === 'removed';
                const done = item.order_item_id != null && itemsCompleted[item.order_item_id];
                const isNew =
                  !isRemoved &&
                  item.order_item_id != null &&
                  newItemIdSet.has(item.order_item_id);

                const allowed = getAllowedComponents(
                  item,
                  includeCategoryIds,
                  excludeCategoryIds,
                  itemComponents,
                  inventoryComponents,
                );

                return (
                  <div
                    key={item.order_item_id ?? idx}
                    className={`transition-opacity ${done ? 'opacity-40' : ''} ${isNew ? 'border-l-2 border-white/30 pl-2 -ml-0.5 bg-white/[0.03] rounded-r-md' : ''} ${isRemoved ? 'opacity-75' : ''}`}
                    onClick={() => toggleItem(item.order_item_id, isRemoved)}
                  >
                    <div className="flex justify-between items-baseline gap-3 mb-1">
                      <span
                        className={`font-semibold text-lg ${isRemoved ? REMOVED_LINE : 'text-white'} ${done && !isRemoved ? 'line-through text-white/50' : ''}`}
                      >
                        {item.name}
                      </span>
                      <span
                        className={`text-base font-medium tabular-nums ${isRemoved ? REMOVED_QTY : 'text-white/50'}`}
                      >
                        ×{item.quantity}
                      </span>
                    </div>

                    {item.comments && (
                      <p className="text-sm text-white/60 italic mb-1 ml-1">{item.comments}</p>
                    )}

                    {(item.selections || []).map((rule) => (
                      <p key={rule.rule_id} className="text-sm text-white/75 ml-2">
                        <span className="font-medium text-white/55">
                          {rule.group_name || `Rule ${rule.rule_id}`}:
                        </span>{' '}
                        {rule.selections.map((s) => s.name).join(', ')}
                      </p>
                    ))}

                    {noComponents.map((c) => (
                      <p key={`rm-${c.id}`} className="text-sm text-red-300/90 ml-2">
                        {c.name}
                      </p>
                    ))}

                    {/* Display allowed components for this item with their matching colors */}
                    {allowed.map(({ component, quantity }) => {
                      const color = getComponentColorStyles(component.name, component.id);
                      return (
                        <div
                          key={component.id}
                          className="text-sm ml-2 font-medium flex items-center gap-1.5 mt-1"
                          style={color.text}
                        >
                          <span className="w-1.5 h-1.5 rounded-full shrink-0" style={color.dot} />
                          <span>
                            {component.name} {quantity !== 1 ? `x${Number(quantity.toFixed(2))}` : ''}
                          </span>
                        </div>
                      );
                    })}

                    {!isLast && <div className="w-full h-px mt-4 bg-white/5" />}
                  </div>
                );
              })}
            </div>
          </motion.div>

          <AnimatePresence>
            {(armed || bump.completing) && (
              <motion.div
                key="bump-confirm"
                onClick={bump.onHeaderTap}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16, ease: CARD_EASE }}
                className="absolute inset-0 z-20 flex cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl bg-emerald-600"
              >
                <div aria-hidden className="absolute h-44 w-44 rounded-full bg-white/20 blur-3xl" />
                <motion.span
                  initial={reduceMotion ? false : { scale: 0.4, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 18, delay: 0.04 }}
                  className="relative flex h-20 w-20 items-center justify-center rounded-full bg-white/15 ring-2 ring-white/40"
                >
                  <Check className="h-11 w-11 text-white" strokeWidth={3} />
                </motion.span>
                <p className="relative text-sm font-semibold uppercase tracking-[0.18em] text-white/90">
                  Tap again to complete
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {isModified ? (
            <motion.div
              aria-hidden
              key={modificationAt}
              initial={reduceMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.25, ease: CARD_EASE }}
              className="absolute inset-0 rounded-2xl border-2 border-dashed border-white/25 pointer-events-none z-10"
            />
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
