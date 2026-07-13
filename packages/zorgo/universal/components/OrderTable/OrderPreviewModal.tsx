"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Order } from "../../interfaces";
import type { EventRow } from "../../log";
import { apiFetch } from "../../utils/api";
import { getEventDisplay } from "../../log/eventDisplay";
import { OrderConfig, ReceiptConfigSchema } from "../../schemas";
import { useModalStore } from "../../store/ModalStore";
import Receipt from "../Receipt";

const ORDER_EVENT_DISPLAY: Record<string, { label: string; color: "blue" | "green" | "red" | "gray" }> = {
  "order.placed":          { label: "Order placed", color: "blue" },
  "device.order_received": { label: "Received",     color: "blue" },
  "order.completed":       { label: "Completed",    color: "green" },
  "order.failed":          { label: "Failed",       color: "red" },
  "order.cancelled":       { label: "Cancelled",    color: "red" },
};

function resolveDisplay(eventName: string) {
  return ORDER_EVENT_DISPLAY[eventName] ?? getEventDisplay(eventName);
}

const COLOR_DOT: Record<string, string> = {
  blue:  "bg-blue-400",
  green: "bg-green-400",
  red:   "bg-red-400",
  gray:  "bg-white/20",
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

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/orders/${order.order_id}/detail`)
      .then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.json(); })
      .then((data) => { if (!cancelled) setEvents(data.order.events ?? []); })
      .catch(() => { if (!cancelled) setEvents([]); });
    return () => { cancelled = true; };
  }, [order.order_id]);

  // ponytail: renders bare content — host ModalMounter provides overlay + panel.
  return (
    <div className="flex flex-col gap-6 min-w-0 text-white">
      <div className="flex items-center justify-between shrink-0">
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
              return (
                <div key={event.id} className="flex items-start shrink-0">
                  <div className="flex flex-col items-center gap-2 min-w-16">
                    <div className={`w-4 h-4 rounded-full shrink-0 ${COLOR_DOT[display.color]}`} />
                    <span className={`text-xs font-medium text-center ${COLOR_TEXT[display.color]}`}>
                      {display.label}
                    </span>
                    <span className="text-white/30 text-xs text-center">
                      {format(new Date(event.created_at), "h:mm a")}
                    </span>
                  </div>
                  {!isLast && (
                    <div className="h-px w-8 bg-white/20 mt-2 shrink-0" />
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
      </div>
    </div>
  );
}

export function openOrderPreviewModal(order: Order) {
  useModalStore.getState().openModal({
    type: "ORDER_PREVIEW_MODAL",
    props: { order },
    displayStyle: "dialog",
  });
}
