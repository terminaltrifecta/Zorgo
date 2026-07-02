// One ticket on the line. Reads schema-mapped Order: comments + group_name + selections[].name
// + components[] (already "No X" by OrderStore for removed bases).
//
// Aging: <10m fresh, 10–20m cool slate, >=20m red overdue. Card surface stays lighterBg.
// Bump: first tap anywhere on the card except an item (header/deadspace) arms (card grows + steady
//   wiggle + emerald halo, board dims); second tap within the window completes (shrink + fade).
//   Tapping an item just toggles it; tapping the dimmed backdrop cancels the arm.
// Void: a POS-cancelled ticket announces (grow + one-shot shake burst + alert haptic, board dims),
//   then settles into a struck-through red card with a dashed red ring until tapped or it expires.
// POS edits (~8s): dashed overlay ring on top of age border — temporary, all tiers. New lines: white rail.

'use client';

import type { Order } from '@zorgo';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Check } from 'lucide-react';
import { haptics } from '@zorgo/universal/utils/haptics';
import { getAllowedComponents } from '@/lib/kdsComponents';
import { getRandomColor } from '@zorgo/universal/utils/misc';
import { playChangeMadeChime } from '@/lib/playOrderChime';
import {
  CARD_EASE,
  BUMP_CONFIRM_MS,
  BUMP_COMPLETE_MS,
  VOID_ANNOUNCE_MS,
  cardAnimate,
  cardTransition,
  type CardMotionState,
} from '@/lib/kdsMotion';
import useInventoryStore from '@zorgo/universal/store/InventoryStore';
import useTableStore from '@zorgo/universal/store/TableStore';
import { getTableDisplay } from '@zorgo/universal/utils/orderUtils';

const orderTypeMap: Record<number, string> = { 1: 'Dine In', 2: 'Take Out', 3: 'Delivery' };
const AGING_MIN = 10;
const OVERDUE_MIN = 20;

const NEUTRAL_DOT = { backgroundColor: 'rgba(255,255,255,0.25)' };
const BUMP_HALO_CLASS =
  'absolute -inset-2 rounded-[1.15rem] bg-emerald-400/20 blur-lg pointer-events-none';
const REMOVED_LINE = 'text-red-300/75 line-through';
const REMOVED_QTY = 'text-red-300/55 line-through';

// Voided ticket: red border + header wash over a faint red surface, plus a dashed red ring (the
// modified-ring treatment recolored). The mod ring is white; both share the same base.
const VOID_BORDER = 'border-red-500/60';
const VOID_HEADER = 'bg-red-500/20';
const VOID_WASH_CLASS = 'absolute inset-0 bg-red-500/10 pointer-events-none z-[1]';
const VOID_RING_CLASS = 'absolute inset-0 rounded-2xl border-2 border-dashed border-red-500/50 pointer-events-none z-10';
const MOD_RING_CLASS = 'absolute inset-0 rounded-2xl border-2 border-dashed border-white/25 pointer-events-none z-10';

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
  /** When set, this ticket was voided (POS-cancelled); timestamp drives the announce. */
  voidedAt?: number;
  /** Clear a voided ticket early (tap to dismiss). */
  onClearVoid?: (orderId: number) => void;
  /** Subtle Y offset (px) applied when armed/announcing so the scaled card stays visible
   *  (top-row nudges down, bottom-row nudges up in two-row layout). */
  armedNudgeY?: number;
  /** Subtle X offset (px) applied when armed/announcing so a corner card scaling up stays
   *  clear of the board's left edge. */
  armedNudgeX?: number;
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

// Two-tap confirm overlay: green panel + checkmark that says "tap again to complete".
function BumpConfirmOverlay({ reduceMotion, onTap }: { reduceMotion: boolean; onTap: () => void }) {
  return (
    <motion.div
      onClick={onTap}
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
  );
}

// Dashed overlay ring — red for a voided ticket, white for a POS-modified one.
function DashedRing({ voided, reduceMotion }: { voided: boolean; reduceMotion: boolean }) {
  return (
    <motion.div
      aria-hidden
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25, ease: CARD_EASE }}
      className={voided ? VOID_RING_CLASS : MOD_RING_CLASS}
    />
  );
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
  voidedAt,
  onClearVoid,
  armedNudgeY = 0,
  armedNudgeX = 0,
}: OrderCardProps) {
  const reduceMotion = useReducedMotion();
  const [elapsed, setElapsed] = useState(getElapsedTime(order.time_placed!));
  const bump = useBumpConfirm(() => onRemove(order.order_id));

  const voided = voidedAt != null;

  // Void announce: when voidedAt first lands, fire the alert haptic and run the enlarge + shake
  // burst for VOID_ANNOUNCE_MS, then settle. Tracked separately so it plays exactly once.
  const [announcing, setAnnouncing] = useState(false);
  const announcedAt = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (voidedAt == null) {
      announcedAt.current = undefined;
      return;
    }
    if (announcedAt.current === voidedAt) return;
    announcedAt.current = voidedAt;
    setAnnouncing(true);
    playChangeMadeChime(); // same alert sound as a POS modification
    if (!reduceMotion) haptics.error();
    const timer = setTimeout(() => setAnnouncing(false), VOID_ANNOUNCE_MS);
    return () => clearTimeout(timer);
  }, [voidedAt, reduceMotion]);

  // Modification announce: replay the void-style enlarge + board dim (without the red void
  // styling) when a POS edit lands, so a change to a live ticket is as impossible to miss as a void.
  const modAnnouncedAt = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!isModified || modificationAt == null) return;
    if (modAnnouncedAt.current === modificationAt) return;
    modAnnouncedAt.current = modificationAt;
    setAnnouncing(true);
    const timer = setTimeout(() => setAnnouncing(false), VOID_ANNOUNCE_MS);
    return () => clearTimeout(timer);
  }, [isModified, modificationAt]);

  // Report focus for both a live arm and a void announce so the board dims + elevates this card.
  const focusActive = bump.armed || bump.completing || announcing;
  useEffect(() => {
    onActiveChange?.(order.order_id, focusActive, bump.disarm);
    return () => {
      if (focusActive) onActiveChange?.(order.order_id, false);
    };
  }, [focusActive, order.order_id, onActiveChange, bump.disarm]);
  const newItemIdSet = new Set(newItemIds);
  const inventoryComponents = useInventoryStore((state) => state.components);
  const itemComponents = useInventoryStore((state) => state.itemComponents);

  const tables = useTableStore((s) => s.tables);
  const tableDisplay = getTableDisplay(order.table_number, tables);

  const minutesPast = parseInt(elapsed.split(':')[0]);
  const tier = ageTier(minutesPast);
  const allItems = order.items || [];

  // A void supersedes an in-progress arm — drop the armed treatment if the ticket gets voided.
  const armed = bump.armed && !bump.completing && !voided;
  const motionState: CardMotionState = bump.completing
    ? 'completing'
    : announcing
      ? 'announcing'
      : armed
        ? 'armed'
        : 'idle';

  const toggleItem = (orderItemId: number | undefined, isRemoved: boolean) => {
    if (voided || isRemoved || orderItemId == null) return;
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
    <div className={`shrink-0 px-1 py-1 flex flex-col min-h-0 ${twoRowMode ? 'h-full' : 'max-h-full'}`}>
      <motion.div
        layout={false}
        animate={cardAnimate(motionState, !!reduceMotion, armedNudgeY, armedNudgeX)}
        transition={cardTransition(motionState)}
        className={`relative w-80 flex flex-col min-h-0 ${twoRowMode ? 'h-full origin-center' : 'max-h-full origin-top'} ${bump.completing ? 'pointer-events-none' : ''}`}
      >
        <motion.div
          aria-hidden
          className={BUMP_HALO_CLASS}
          initial={false}
          animate={{ opacity: armed || bump.completing ? 1 : 0 }}
          transition={{ duration: 0.22, ease: CARD_EASE }}
        />

        <div className="relative h-full flex flex-col">
          <motion.div
            initial={false}
            onClick={voided ? () => onClearVoid?.(order.order_id) : bump.onHeaderTap}
            className={`relative flex flex-col cursor-pointer rounded-2xl overflow-hidden border bg-lighterBg min-h-0 ${twoRowMode ? 'h-full' : 'max-h-full'} ${voided ? VOID_BORDER : TIER_BORDER[tier]}`}
          >
            {voided ? <div aria-hidden className={VOID_WASH_CLASS} /> : null}
            {/* No onClick — taps bubble to the card so header/deadspace both arm the bump. */}
            <div
              className={`relative z-[2] px-5 py-4 flex justify-between items-start shrink-0 border-b border-white/5 ${voided ? VOID_HEADER : TIER_HEADER[tier]}`}
            >
              <div className="flex-1 pr-3 min-w-0">
                <h3 className="font-semibold text-lg leading-tight text-white truncate" title={fullName}>
                  {truncateName(fullName)}
                </h3>
                <p className="text-xs uppercase tracking-widest text-white/50 mt-1 truncate">
                  {orderTypeMap[order.type_id]}{tableDisplay ? ` · Table ${tableDisplay}` : ''}
                </p>
              </div>
              {voided ? (
                <div className="text-right font-bold text-lg uppercase tracking-wide text-red-300 whitespace-nowrap">
                  Voided
                </div>
              ) : (
                <div className={`text-right font-bold text-2xl tabular-nums whitespace-nowrap ${TIER_TIME[tier]}`}>
                  {elapsed}
                </div>
              )}
            </div>

            <div className={`relative z-[2] px-5 py-4 space-y-4 overflow-y-auto min-h-0 ${twoRowMode ? 'flex-1' : ''}`}>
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
                  itemComponents,
                  inventoryComponents,
                );

                return (
                  <div
                    key={item.order_item_id ?? idx}
                    className={`transition-opacity ${done ? 'opacity-40' : ''} ${voided ? 'opacity-60' : ''} ${isNew ? 'border-l-2 border-white/30 pl-2 -ml-0.5 bg-white/[0.03] rounded-r-md' : ''} ${isRemoved ? 'opacity-75' : ''}`}
                    onClick={(e) => {
                      // Stop bubbling so tapping an item only toggles it — the card-level
                      // tap (deadspace/header) is what arms/completes the order.
                      e.stopPropagation();
                      toggleItem(item.order_item_id, isRemoved);
                    }}
                  >
                    <div className="flex justify-between items-baseline gap-3 mb-1">
                      <span
                        className={`font-semibold text-lg ${isRemoved ? REMOVED_LINE : 'text-white'} ${(voided || done) && !isRemoved ? 'line-through text-white/50' : ''}`}
                        style={
                          !isRemoved && !voided && !done
                            ? { color: getRandomColor(item.name) }
                            : undefined
                        }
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

                    {/* Allowed components for this item — name only; serving counts are nudged
                        recipe values and not useful on the line. */}
                    {allowed.map(({ component }) => (
                        <div
                          key={component.id}
                          className="text-sm ml-2 font-medium flex items-center gap-1.5 mt-1 text-white/45"
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={NEUTRAL_DOT}
                          />
                          <span>{component.name}</span>
                        </div>
                      ))}

                    {!isLast && <div className="w-full h-px mt-4 bg-white/5" />}
                  </div>
                );
              })}
            </div>
          </motion.div>

          <AnimatePresence>
            {(armed || bump.completing) && !voided && (
              <BumpConfirmOverlay key="bump-confirm" reduceMotion={!!reduceMotion} onTap={bump.onHeaderTap} />
            )}
          </AnimatePresence>

          {voided || isModified ? (
            <DashedRing key={voided ? 'voided' : modificationAt} voided={voided} reduceMotion={!!reduceMotion} />
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}
