// One ticket on the line. Reads schema-mapped Order: comments + group_name + selections[].name
// + components[] (already "No X" by OrderStore for removed bases). Double-tap header to bump.
//
// Aging: <10m fresh, 10–20m cool slate, >=20m red overdue. Card surface stays lighterBg.
// Bump: first header tap arms (fast wiggle + warm halo); second tap within window completes.
// POS edits (~8s): dashed white ring only — no badge, no pulse. New lines: subtle white rail.

'use client';

import { Order } from '@zorgo';
import { ORDER_STORE_CONSTANTS } from '@zorgo/universal/constants';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useKdsDeviceSettings } from '@/lib/useKdsDeviceSettings';
import { getAllowedComponents, getComponentColor } from './ComponentsSidebar';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';

const orderTypeMap: Record<number, string> = { 1: 'Dine In', 2: 'Take Out', 3: 'Delivery' };
const AGING_MIN = 10;
const OVERDUE_MIN = 20;

const BUMP_CONFIRM_MS = 2000;
const BUMP_COMPLETE_MS = 220;
const SHAKE_DEG = 1.5;
const SHAKE_DURATION_S = 0.07;
const CARD_EASE = [0.16, 1, 0.3, 1] as const;
const BUMP_HALO_CLASS =
  'absolute -inset-1.5 rounded-[1.05rem] bg-amber-200/[0.09] blur-md pointer-events-none';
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
  toggleItemComplete: (orderItemId: number) => void;
  modifiedAt?: number;
  newItemIds?: number[];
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
      completeTimer.current = setTimeout(onConfirm, BUMP_COMPLETE_MS);
      return;
    }
    setArmed(true);
    confirmTimer.current = setTimeout(disarm, BUMP_CONFIRM_MS);
  }, [armed, completing, clearConfirmTimer, disarm, onConfirm]);

  return { armed, completing, disarm, onHeaderTap };
}

function useModificationHighlight(modifiedAt?: number) {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!modifiedAt) {
      setActive(false);
      return;
    }
    const remaining = modifiedAt + ORDER_STORE_CONSTANTS.MODIFICATION_HIGHLIGHT_MS - Date.now();
    if (remaining <= 0) {
      setActive(false);
      return;
    }
    setActive(true);
    const timer = setTimeout(() => setActive(false), remaining);
    return () => clearTimeout(timer);
  }, [modifiedAt]);

  return active;
}

export default function OrderCard({
  order,
  toggleItemComplete,
  onRemove,
  twoRowMode = false,
  modifiedAt,
  newItemIds = [],
}: OrderCardProps) {
  const reduceMotion = useReducedMotion();
  const [elapsed, setElapsed] = useState(getElapsedTime(order.time_placed!));
  const bump = useBumpConfirm(() => onRemove(order.order_id));
  const isModified = useModificationHighlight(modifiedAt);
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
  const [itemsCompleted, setItemsCompleted] = useState<Record<number, boolean>>({});

  const armed = bump.armed && !bump.completing;
  const wiggle = armed && !reduceMotion;

  const toggleItem = (orderItemId: number | undefined, isRemoved: boolean) => {
    if (isRemoved || orderItemId == null) return;
    if (bump.armed) bump.disarm();
    setItemsCompleted((prev) => ({ ...prev, [orderItemId]: !prev[orderItemId] }));
    toggleItemComplete(orderItemId);
  };

  useEffect(() => {
    const interval = setInterval(() => setElapsed(getElapsedTime(order.time_placed!)), 1000);
    return () => clearInterval(interval);
  }, [order.time_placed]);

  useEffect(() => {
    setItemsCompleted({});
  }, [order.order_id, modifiedAt]);

  const fullName = `${order.customer.first_name} ${order.customer.last_name}`;

  return (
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
        <motion.div
          aria-hidden
          className={BUMP_HALO_CLASS}
          initial={false}
          animate={{ opacity: armed ? 1 : 0 }}
          transition={{ duration: 0.22, ease: CARD_EASE }}
        />

        <div className="relative">
          {isModified && tier !== 'fresh' && (
            <div
              aria-hidden
              className="absolute inset-0 rounded-2xl border border-dashed border-white/20 pointer-events-none"
            />
          )}

          <motion.div
            key={isModified ? modifiedAt : 'idle'}
            initial={isModified && !reduceMotion ? { opacity: 0.92 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.45, ease: CARD_EASE }}
            className={`relative flex flex-col cursor-pointer rounded-2xl overflow-hidden border bg-lighterBg ${twoRowMode ? 'h-full min-h-0' : 'h-fit'} ${
              isModified && tier === 'fresh'
                ? 'border-dashed border-white/25'
                : TIER_BORDER[tier]
            }`}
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
                const firstComp = allowed[0]?.component;
                const componentColor = firstComp ? getComponentColor(firstComp.id) : null;

                return (
                  <div
                    key={item.order_item_id ?? idx}
                    className={`transition-opacity ${done ? 'opacity-40' : ''} ${isNew ? 'border-l-2 border-white/30 pl-2 -ml-0.5 bg-white/[0.03] rounded-r-md' : ''} ${isRemoved ? 'opacity-75' : ''}`}
                    onClick={() => toggleItem(item.order_item_id, isRemoved)}
                  >
                    <div className="flex justify-between items-baseline gap-3 mb-1">
                      <span
                        className={`font-semibold text-lg ${isRemoved ? REMOVED_LINE : (componentColor ? componentColor.text : 'text-white')} ${done && !isRemoved ? 'line-through text-white/50' : ''}`}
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
                      const color = getComponentColor(component.id);
                      return (
                        <div
                          key={component.id}
                          className={`text-sm ${color.text} ml-2 font-medium flex items-center gap-1.5 mt-1`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${color.bg} border ${color.border}`} />
                          <span>
                            {component.name} {quantity > 1 ? `x${quantity}` : ''}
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
        </div>
      </motion.div>
    </div>
  );
}
