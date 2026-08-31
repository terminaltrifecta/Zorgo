"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { API_BASE_URL, LocationStore } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { useAccess } from "@zorgo/universal/hooks/useAccess";
import { authorize, isPageCapability } from "@zorgo/universal/capabilities";
import { OrderItemized, OrderStatus, isConfirmable } from "@zorgo/universal/components";
import type { Capability, DetailedOrder } from "@zorgo/universal";

// TEMPORARY — Phase 0 diagnosis of the missing confirm button. Flip to false or delete
// this and every `debug(...)` call once the cause is known.
const DEBUG = true;
const debug = (label: string, detail: unknown) =>
  DEBUG && console.log(`[order-page] ${label}`, detail);

// Two audiences, one page. A `?token=` link (customer, or staff whose invite was never
// accepted) has no ztech session and hits the pre-auth /catering/order/:id read; anyone
// browsing ztech with a session goes through the ordinary session-gated /orders/:id/detail.
// Either way OrderStatus itself never fetches — this page is the one thing that owns that.
//
// The two are not exclusive: a manager clicks the link out of their own notification email
// while signed in. Everything below unions the two authorities rather than branching on
// which one the URL happens to name.
export default function OrderPage() {
  const params = useParams();
  const orderId = params.orderId as string;
  const token = useSearchParams().get("token");
  const { user, access, portalRole, can: sessionCan } = useAccess();
  const locations = LocationStore((state) => state.locations);
  const selectedFranchiseId = LocationStore((state) => state.franchiseId);
  const selectedLocation = LocationStore((state) => state.selectedLocation);

  const [order, setOrder] = useState<DetailedOrder | null>(null);
  const [capabilities, setCapabilities] = useState<Capability[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  async function load() {
    setError(null);
    debug("load()", { orderId, hasToken: token != null, signedIn: user != null, API_BASE_URL });
    try {
      if (token) {
        const res = await fetch(`${API_BASE_URL}/catering/order/${orderId}?token=${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        debug("token read", {
          status: res.status,
          bodyKeys: Object.keys(data),
          // Absent (not empty) means the main_service predates the field.
          capabilities: data.capabilities,
          error: data.error,
        });
        if (res.ok) {
          setOrder(data.order);
          setCapabilities(data.capabilities ?? []);
          return;
        }
        // A dead link in the hands of someone who is signed in isn't an error — the
        // session answers the same read. Only a signed-out visitor is actually stuck.
        if (res.status !== 401 || !user) throw new Error(data.error ?? "Could not load this order.");
        debug("token read failed, falling back to the session read", { status: res.status });
        setCapabilities(null);
      }

      const res = await apiFetch(`/orders/${orderId}/detail`);
      const data = await res.json().catch(() => ({}));
      debug("session read", { status: res.status, bodyKeys: Object.keys(data), error: data.error });
      if (!res.ok) throw new Error(data.error ?? "Could not load this order.");
      setOrder(data.order);
    } catch (err) {
      debug("load() threw", err);
      setError(err instanceof Error ? err.message : "Could not load this order.");
    }
  }

  // The layout holds this page back until the session is resolved, so `user` is settled
  // by the time the token branch above asks whether it may fall back.
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, token]);

  // The server authorizes an order action against the order's *own* franchise and location
  // (`GET /orders/:id/detail`, `POST /catering/confirm`). `useAccess().can` answers for
  // whichever franchise is currently selected, which need not be this one — someone who
  // arrived from an email link may have selected none at all. So ask about the order's
  // tenant as well, and the button matches what the endpoint will do.
  const orderFranchiseId =
    order?.franchise_id ??
    locations.find((l) => l.location_id === order?.location_id)?.franchise_id ??
    null;

  const sessionCanForOrder = (capability: Capability) => {
    if (!order || isPageCapability(capability)) return false;
    return authorize(access, {
      capability,
      franchiseId: orderFranchiseId,
      locationId: order.location_id,
      portal: portalRole != null,
    });
  };

  const can = (capability: Capability) =>
    sessionCan(capability) ||
    sessionCanForOrder(capability) ||
    (capabilities ?? []).includes(capability);

  // TEMPORARY. Every input the confirm button depends on, in the order it is consulted,
  // so one page load says which link is the broken one.
  useEffect(() => {
    if (!DEBUG) return;
    debug("session", {
      userId: user?.id ?? null,
      email: user?.email ?? null,
      portalRole,
      franchiseIds: access.franchiseIds,
      locationIds: access.locationIds,
      // role + overrides per franchise — what resolveCapabilities actually reads.
      franchises: access.franchises,
    });
    debug("LocationStore", {
      selectedFranchiseId: selectedFranchiseId ?? null,
      selectedLocationId: selectedLocation?.location_id ?? null,
      locationCount: locations.length,
      knownLocationIds: locations.map((l) => l.location_id),
    });
    debug("order", {
      loaded: order != null,
      error,
      orderId: order?.order_id,
      order_status: order?.order_status,
      is_catering: order?.is_catering,
      location_id: order?.location_id,
      franchise_id: order?.franchise_id,
      resolvedOrderFranchiseId: orderFranchiseId,
      // The button needs a confirmable order as well as the capability.
      isConfirmable: order ? isConfirmable(order) : null,
    });
    debug("catering.confirm", {
      viaSelectedFranchise: sessionCan("catering.confirm"),
      viaOrderTenant: sessionCanForOrder("catering.confirm"),
      viaToken: (capabilities ?? []).includes("catering.confirm"),
      tokenCapabilities: capabilities,
      union: can("catering.confirm"),
      buttonShows: order != null && can("catering.confirm") && isConfirmable(order),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, access, portalRole, selectedFranchiseId, selectedLocation, locations, order, capabilities, error]);

  async function handleConfirm() {
    setConfirming(true);
    setConfirmError(null);
    try {
      // Route by which authority grants the confirm, not by the URL that got us here.
      // /orders/:id/confirm sits behind the gateway's session-auth middleware — unreachable
      // for an anonymous token holder — so a token confirms through /catering/confirm, the
      // one route mounted ahead of that middleware. But a *customer* token resolves to zero
      // capabilities, so sending a signed-in manager down that path just to honour the `?token=`
      // in their address bar would 403 against access they hold outright.
      const viaSession = !token || sessionCan("catering.confirm") || sessionCanForOrder("catering.confirm");
      const res = viaSession
        ? await apiFetch(`/orders/${orderId}/confirm`, { method: "POST" })
        : await fetch(`${API_BASE_URL}/catering/confirm`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
            cache: "no-store",
          });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
      await load();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Could not confirm the order.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="min-h-screen bg-primaryBg text-white flex justify-center px-4 py-12">
      <div className="w-full max-w-lg flex flex-col gap-6">
        <h1 className="text-2xl font-semibold">Order #{orderId}</h1>
        {error && <span className="text-red-400 text-sm">{error}</span>}
        {order && (
          <>
            <OrderStatus
              order={order}
              can={can}
              onConfirm={handleConfirm}
              confirming={confirming}
              confirmError={confirmError}
            />
            <OrderItemized order={order} />
          </>
        )}
      </div>
    </div>
  );
}
