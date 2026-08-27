"use client";

import { useEffect, useState } from "react";
import { Order, DetailedOrder } from "../../interfaces";
import { apiFetch } from "../../utils/api";
import { OrderConfig, ReceiptConfigSchema } from "../../schemas";
import { useModalStore } from "../../store/ModalStore";
import { useAccess } from "../../hooks/useAccess";
import Receipt from "../Receipt";
import { OrderStatus } from "../OrderStatus";

const defaultReceiptConfig = ReceiptConfigSchema.parse({});

interface OrderPreviewModalProps {
  order: Order;
}

export function OrderPreviewModal({ order }: OrderPreviewModalProps) {
  const close = useModalStore((s) => s.close);
  const { can } = useAccess();
  const [detail, setDetail] = useState<DetailedOrder | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  async function loadDetail() {
    try {
      const res = await apiFetch(`/orders/${order.order_id}/detail`);
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setDetail(data.order);
    } catch {
      setDetail({ ...order, events: [] });
    }
  }

  useEffect(() => {
    let cancelled = false;
    apiFetch(`/orders/${order.order_id}/detail`)
      .then((res) => { if (!res.ok) throw new Error(`${res.status}`); return res.json(); })
      .then((data) => { if (!cancelled) setDetail(data.order); })
      .catch(() => { if (!cancelled) setDetail({ ...order, events: [] }); });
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
      await loadDetail();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Could not confirm the order.");
    } finally {
      setConfirming(false);
    }
  }

  // ponytail: renders bare content — host ModalMounter provides overlay + panel.
  return (
    <div className="flex flex-col gap-6 min-w-0 text-white">
      <div className="flex items-center justify-between shrink-0 bg-white/5 rounded-xl px-4 py-3 -mx-2">
        <a
          href={`/order/${order.order_id}`}
          className="font-semibold text-base hover:text-white/70 transition-colors"
        >
          Order #{order.order_id} ↗
        </a>
        <button
          onClick={close}
          className="text-white/40 hover:text-white/80 transition-colors text-xl leading-none"
          aria-label="Close"
        >
          ×
        </button>
      </div>

      <div className="flex flex-col gap-6 overflow-y-auto">
        {detail && (
          <OrderStatus
            order={detail}
            can={can}
            onConfirm={handleConfirm}
            confirming={confirming}
            confirmError={confirmError}
          />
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
    displayStyle: "sheet",
  });
}
