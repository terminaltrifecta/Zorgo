"use client";

import { useEffect, useState } from "react";
import { format, differenceInMilliseconds } from "date-fns";
import type { SVGProps } from "react";
import {
  ShoppingBag,
  Package,
  CreditCard,
  DoubleCheck,
  BadgeCheck,
  CheckCircle,
  Mail,
  XmarkCircle,
  Slash,
  Clock,
} from "iconoir-react";
import { Order } from "../../interfaces";
import type { EventRow } from "../../log";
import { apiFetch } from "../../utils/api";
import { getEventDisplay } from "../../log/eventDisplay";
import { ORDER_STORE_CONSTANTS } from "../../constants";
import { OrderConfig, ReceiptConfigSchema } from "../../schemas";
import { useModalStore } from "../../store/ModalStore";
import Receipt from "../Receipt";

type IconComponent = React.FC<SVGProps<SVGSVGElement>>;

const ORDER_EVENT_DISPLAY: Record<string, { label: string; color: "blue" | "green" | "red" | "gray"; icon?: IconComponent }> = {
  "order.placed":               { label: "Order placed",  color: "blue",  icon: ShoppingBag },
  "device.order_received":      { label: "Received",      color: "blue",  icon: Package },
  "order.requested":            { label: "Requested",     color: "blue",  icon: Clock },
  "order.paid":                 { label: "Paid",          color: "green", icon: CreditCard },
  "device.order_acknowledged":  { label: "Acknowledged",  color: "blue",  icon: DoubleCheck },
  "order.confirmed":            { label: "Confirmed",     color: "green", icon: CheckCircle },
  "order.confirmation_email_sent": { label: "Confirmation email sent", color: "green", icon: Mail },
  "order.completed":            { label: "Completed",     color: "green", icon: BadgeCheck },
  "order.failed":               { label: "Failed",        color: "red",   icon: XmarkCircle },
  "order.canceled":             { label: "Cancelled",     color: "red",   icon: Slash },
  // Rows written before the id lost its second "l" — still in the events table.
  "order.cancelled":            { label: "Cancelled",     color: "red",   icon: Slash },
  "order.catering.requested":   { label: "Requested",     color: "blue",  icon: Clock },
  "order.catering.confirmed":   { label: "Confirmed",     color: "green", icon: CheckCircle },
  "order.catering.charge_failed": { label: "Charge failed", color: "red", icon: XmarkCircle },
};

function resolveDisplay(eventName: string) {
  return ORDER_EVENT_DISPLAY[eventName] ?? getEventDisplay(eventName);
}

function fmtDelta(ms: number) {
  if (ms < 1_000)     return `${ms}ms`;
  if (ms < 60_000)    return `${Math.round(ms / 1_000)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  return `${Math.round(ms / 3_600_000)}h`;
}

const COLOR_BG: Record<string, string> = {
  blue:  "bg-blue-500/20",
  green: "bg-green-500/20",
  red:   "bg-red-500/20",
  gray:  "bg-white/10",
};

const COLOR_ICON: Record<string, string> = {
  blue:  "text-blue-400",
  green: "text-green-400",
  red:   "text-red-400",
  gray:  "text-white/30",
};

const COLOR_TEXT: Record<string, string> = {
  blue:  "text-blue-400",
  green: "text-green-400",
  red:   "text-red-400",
  gray:  "text-white/30",
};

const defaultReceiptConfig = ReceiptConfigSchema.parse({});

interface OrderPreviewModalProps {
  order: Order;
}

export function OrderPreviewModal({ order }: OrderPreviewModalProps) {
  const close = useModalStore((s) => s.close);
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [status, setStatus] = useState(order.order_status);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  async function loadEvents() {
    try {
      const res = await apiFetch(`/orders/${order.order_id}/detail`);
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setEvents(data.order.events ?? []);
    } catch {
      setEvents([]);
    }
  }

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/orders/${order.order_id}/detail`)
      .then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.json(); })
      .then((data) => { if (!cancelled) setEvents(data.order.events ?? []); })
      .catch(() => { if (!cancelled) setEvents([]); });
    return () => { cancelled = true; };
  }, [order.order_id]);

  async function handleConfirm() {
    setConfirming(true);
    setConfirmError(null);
    try {
      const res = await apiFetch(`/orders/${order.order_id}/confirm`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `Server error: ${res.status}`);
      }
      setStatus(ORDER_STORE_CONSTANTS.ORDER_STATUS.CONFIRMED);
      await loadEvents();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Could not confirm the order.");
    } finally {
      setConfirming(false);
    }
  }

  const isRequested = status === ORDER_STORE_CONSTANTS.ORDER_STATUS.REQUESTED;

  // ponytail: renders bare content — host ModalMounter provides overlay + panel.
  return (
    <div className="flex flex-col gap-6 min-w-0 text-white">
      <div className="flex items-center justify-between shrink-0 bg-white/5 rounded-xl px-4 py-3 -mx-2">
        <span className="font-semibold text-base">Order #{order.order_id}</span>
        <button
          onClick={close}
          className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <div className="flex flex-col gap-6 overflow-y-auto">
        {events !== null && events.length > 0 && (
          <div className="flex items-start overflow-x-auto pb-2">
            {events.map((event, idx) => {
              const display = resolveDisplay(event.event_name);
              const isLast = idx === events.length - 1;
              const Icon = (display as any).icon as IconComponent | undefined;
              return (
                <div key={event.id} className="flex items-start shrink-0">
                  <div className="flex flex-col items-center gap-2 min-w-20">
                    <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${COLOR_BG[display.color]}`}>
                      {Icon
                        ? <Icon width={18} height={18} className={COLOR_ICON[display.color]} />
                        : <div className={`w-2 h-2 rounded-full ${COLOR_BG[display.color]?.replace("/20", "/60") ?? ""}`} />
                      }
                    </div>
                    <span className={`text-xs font-medium text-center ${COLOR_TEXT[display.color]}`}>
                      {display.label}
                    </span>
                    <span className="text-white/30 text-xs text-center">
                      {format(new Date(event.created_at), "h:mm a")}
                    </span>
                  </div>
                  {!isLast && (
                    <div className="flex flex-col items-center gap-1 mt-4 shrink-0">
                      <div className="h-px w-8 bg-white/20" />
                      <span className="text-white/30 text-xs">
                        {fmtDelta(differenceInMilliseconds(new Date(events[idx + 1]!.created_at), new Date(event.created_at)))}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <Receipt
          order={{ ...order, subtotal: order.subtotal ?? 0 } as OrderConfig}
          config={defaultReceiptConfig}
          tableDisplay={order.table_number != null ? String(order.table_number) : undefined}
        />

        {isRequested && (
          <div className="flex flex-col gap-2">
            <button
              onClick={handleConfirm}
              disabled={confirming}
              className="w-full py-4 rounded-lg text-base font-bold text-white bg-green-600 hover:bg-green-500 disabled:opacity-60 transition-colors"
            >
              {confirming ? "Confirming…" : "Confirm This Order"}
            </button>
            {confirmError && <span className="text-red-400 text-xs text-center">{confirmError}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export function openOrderPreviewModal(order: Order) {
  useModalStore.getState().openModal({
    type: "ORDER_PREVIEW_MODAL",
    props: { order },
    displayStyle: "sheet",
  });
}
