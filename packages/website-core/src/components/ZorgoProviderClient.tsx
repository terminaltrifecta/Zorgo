"use client";
import React, { useEffect, useState, Suspense } from "react";
import {
  MenuStore,
  LocationStore,
  BrandingStore,
  PaymentStore,
  CartStore,
  ZorgoConfig,
  WebsiteCoreStore,
  RecommendationStore,
  PromotionStore,
  Platforms,
  calculatePromoDiscount,
  enableCartPersistence,
} from "@zorgo/universal";
import { registerTokenProvider } from "@zorgo/universal/utils/api";
import type { Promotion } from "@zorgo/universal/interfaces";
import { useTracking } from "../hooks/useTracking";
import { CookieConsent } from "./CookieConsent";
import { ConfirmationModal } from "./ConfirmationModal";

function TrackingWithSearchParams() {
  useTracking();
  return null;
}

export default function ZorgoProviderClient({
  token,
  configProp,
  children,
}: {
  token: string;
  configProp?: ZorgoConfig;
  children: React.ReactNode;
}) {
  const franchiseId = LocationStore((state) => state.franchiseId);
  const [trackingReady, setTrackingReady] = useState(false);
  const [pendingPromo, setPendingPromo] = useState<Promotion | null>(null);

  useEffect(() => {
    enableCartPersistence(); // persist cart for only web orders so page change doesnt clear
    CartStore.getState().setOnBestPromoChange((promo) => setPendingPromo(promo));
    CartStore.setState((state) => ({
      workingOrder: { ...state.workingOrder, method_id: 2, type_id: 2 },
    }));
  }, []);

  useEffect(() => {
    LocationStore.getState().initialize({ token });
    WebsiteCoreStore.getState().initialize({ token, config: configProp });
    registerTokenProvider(() => Promise.resolve(WebsiteCoreStore.getState().token ?? null));
  }, [token]);

  useEffect(() => {
    if (franchiseId) setTrackingReady(true);
  }, [franchiseId]);

  useEffect(() => {
    const t = setTimeout(() => setTrackingReady(true), 2000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!franchiseId) return;
    MenuStore.getState().start({
      franchiseId,
      platform: Platforms.Website,
      visibilityMode: "runtime",
    });
    BrandingStore.getState().initialize();
  }, [franchiseId]);

  const selectedLocation = LocationStore((state) => state.selectedLocation);
  useEffect(() => {
    if (!selectedLocation) return;
    PaymentStore.getState().start();
  }, [selectedLocation]);

  // Cart's workingOrder.location_id only gets set here otherwise once, at
  // module init, before LocationStore has hydrated — promo eligibility
  // checks need the real value as soon as it's known, not just at submit.
  useEffect(() => {
    if (!selectedLocation) return;
    CartStore.getState().setLocationId(selectedLocation.location_id);
  }, [selectedLocation]);

  useEffect(() => {
    if (!franchiseId) return;
    PromotionStore.getState()
      .getActivePromotions(franchiseId, selectedLocation?.location_id, Platforms.Website)
      .then(() => CartStore.getState().checkBestPromo());
  }, [franchiseId, selectedLocation]);

  const userKey = WebsiteCoreStore((state) => state.getAnonymousId());

  useEffect(() => {
    if (!selectedLocation || !userKey) return;
    RecommendationStore.getState().fetchRecommendations({
      userKey,
      locationId: selectedLocation.location_id,
      topK: 5,
    });
  }, [selectedLocation, userKey]);

  return (
    <>
      {trackingReady && (
        <Suspense>
          <TrackingWithSearchParams />
        </Suspense>
      )}
      <CookieConsent />
      <ConfirmationModal
        open={pendingPromo !== null}
        header="Better offer available"
        subtitle={pendingPromo?.name}
        callout={
          pendingPromo
            ? (() => {
              const savings = calculatePromoDiscount(
                pendingPromo,
                CartStore.getState().workingOrder,
                new Date(),
              );
              return savings > 0 ? `Save $${(savings / 100).toFixed(2)}` : undefined;
            })()
            : undefined
        }
        buttonLayout="column"
        confirmText="Apply to my order"
        rejectText="No thanks"
        onConfirm={() => {
          if (pendingPromo) CartStore.getState().applyOrderPromotion(pendingPromo);
          setPendingPromo(null);
        }}
        onReject={() => {
          if (pendingPromo?.id) CartStore.getState().dismissPromo(pendingPromo.id);
          setPendingPromo(null);
        }}
      />
      {children}
    </>
  );
}
