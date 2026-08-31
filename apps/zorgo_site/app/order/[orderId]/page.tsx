"use client";

import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { Download } from "iconoir-react";
import { API_BASE_URL, LocationStore } from "@zorgo";
import { apiFetch } from "@zorgo/universal/utils/api";
import { useAccess } from "@zorgo/universal/hooks/useAccess";
import { authorize, isPageCapability } from "@zorgo/universal/capabilities";
import { OrderItemized, OrderStatus, isConfirmable } from "@zorgo/universal/components";
import { getOrderComponentBreakdown } from "@zorgo/universal";
import type { Capability, DetailedOrder } from "@zorgo/universal";
import { PortionBreakdown } from "./PortionBreakdown";

// Matches UserList's rounded-2xl/border-white/10/bg-lighterBg chrome, so this page and
// /users read as the same product rather than two eras of it.
const CARD = "rounded-2xl border border-white/10 bg-lighterBg p-6";
const SECTION_LABEL = "text-xs font-semibold uppercase tracking-widest text-white/40";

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
  const [pdfError, setPdfError] = useState<string | null>(null);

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

  // Decides the receipt/portion grid's column count — PortionBreakdown renders nothing for
  // a non-catering order, and a lone empty card next to the receipt would look broken.
  const hasPortions = order != null && getOrderComponentBreakdown(order).length > 0;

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

  // The route is session-gated (Bearer token via apiFetch), not token-in-URL like the
  // catering read above, so a plain <a href> would ship the download with no auth header.
  async function handleDownloadPdf(variant: "brief" | "receipt") {
    setPdfError(null);
    try {
      const res = await apiFetch(`/orders/${orderId}/pdf?variant=${variant}`);
      if (!res.ok) throw new Error("Could not generate the PDF.");
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `order-${orderId}-${variant}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not generate the PDF.");
    }
  }

  return (
    <div className="min-h-screen bg-primaryBg text-white px-4 py-8 sm:px-6 sm:py-10 lg:px-16 lg:py-12">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Order #{orderId}</h1>
        {error && <span className="text-red-400 text-sm">{error}</span>}
        {order && (
          <div className="flex flex-col gap-6">
            <div className={CARD}>
              <h2 className={`${SECTION_LABEL} mb-4`}>Order journey</h2>
              <OrderStatus
                order={order}
                can={can}
                onConfirm={handleConfirm}
                confirming={confirming}
                confirmError={confirmError}
              />
            </div>

            <div className={`grid items-start gap-6 ${hasPortions ? "lg:grid-cols-2" : ""}`}>
              <div className={`${CARD} min-w-0 flex flex-col gap-3`}>
                <h2 className={SECTION_LABEL}>Receipt</h2>
                <OrderItemized order={order} />
              </div>
              {hasPortions && (
                <div className={`${CARD} min-w-0`}>
                  <PortionBreakdown order={order} />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-3">
                <PdfButton onClick={() => handleDownloadPdf("brief")}>Download brief</PdfButton>
                <PdfButton onClick={() => handleDownloadPdf("receipt")}>Download receipt</PdfButton>
              </div>
              {pdfError && <span className="text-red-400 text-sm">{pdfError}</span>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Matches UserList's CONTROL/CHIP treatment — a quiet bordered chip, not a filled CTA;
// this is a secondary action next to the order itself.
function PdfButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3 py-1.5 text-sm font-medium text-white/70 transition-colors hover:border-white/20 hover:bg-white/10 hover:text-white"
    >
      <Download className="h-4 w-4" />
      {children} (PDF)
    </button>
  );
}
