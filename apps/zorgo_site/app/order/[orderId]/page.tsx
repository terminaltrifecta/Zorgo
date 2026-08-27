"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { API_BASE_URL } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { useAccess } from "@zorgo/universal/hooks/useAccess";
import { OrderStatus } from "@zorgo/universal/components";
import type { Capability, DetailedOrder } from "@zorgo/universal";

// Two audiences, one page. A `?token=` link (customer, or staff whose invite was never
// accepted) has no ztech session and hits the pre-auth /catering/order/:id read; anyone
// browsing ztech with a session goes through the ordinary session-gated /orders/:id/detail.
// Either way OrderStatus itself never fetches — this page is the one thing that owns that.
export default function OrderPage() {
  const params = useParams();
  const orderId = params.orderId as string;
  const token = useSearchParams().get("token");
  const { can: sessionCan } = useAccess();

  const [order, setOrder] = useState<DetailedOrder | null>(null);
  const [capabilities, setCapabilities] = useState<Capability[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  async function load() {
    try {
      if (token) {
        const res = await fetch(`${API_BASE_URL}/catering/order/${orderId}?token=${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load this order.");
        setOrder(data.order);
        setCapabilities(data.capabilities);
      } else {
        const res = await apiFetch(`/orders/${orderId}/detail`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Could not load this order.");
        setOrder(data.order);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load this order.");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, token]);

  async function handleConfirm() {
    setConfirming(true);
    setConfirmError(null);
    try {
      // /orders/:id/confirm sits behind the gateway's session-auth middleware — unreachable
      // for an anonymous token holder — so a token confirms through /catering/confirm instead,
      // the one route mounted ahead of that middleware. A session confirms under its own auth.
      const res = token
        ? await fetch(`${API_BASE_URL}/catering/confirm`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
            cache: "no-store",
          })
        : await apiFetch(`/orders/${orderId}/confirm`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
      await load();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Could not confirm the order.");
    } finally {
      setConfirming(false);
    }
  }

  const can = token ? (capability: Capability) => (capabilities ?? []).includes(capability) : sessionCan;

  return (
    <div className="min-h-screen bg-primaryBg text-white flex justify-center px-4 py-12">
      <div className="w-full max-w-lg flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">Order #{orderId}</h1>
        {error && <span className="text-red-400 text-sm">{error}</span>}
        {order && (
          <OrderStatus
            order={order}
            can={can}
            onConfirm={handleConfirm}
            confirming={confirming}
            confirmError={confirmError}
          />
        )}
      </div>
    </div>
  );
}
