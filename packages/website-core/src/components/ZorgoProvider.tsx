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
} from "@zorgo/universal";
import { registerTokenProvider } from "@zorgo/universal/utils/api";
import type { Promotion } from "@zorgo/universal/interfaces";
import { useTracking } from "../hooks/useTracking";
import { CookieConsent } from "./CookieConsent";
import { ConfirmationModal } from "./ConfirmationModal";

// useSearchParams inside useTracking needs its own Suspense boundary in the App Router.
function TrackingWithSearchParams() {
  useTracking();
  return null;
}

/**
 * Initializes zustand store for website core. Sets up the stores and initializes all necessary data.
 * @param resolvedApiKey - The Zorgo API key for the franchise
 * @param configProp - Special configurations & overrides for universal customization
 * @param children - The children to render
 */
export function ZorgoProvider({
  apiKey,
  token,
  configProp,
  children,
}: {
  apiKey?: string;
  token?: string;
  configProp?: ZorgoConfig;
  children: React.ReactNode;
}) {
  const resolvedToken = token;
  const resolvedApiKey = apiKey || (resolvedToken ? undefined : process.env.NEXT_PUBLIC_ZORGO_API_KEY);

  const franchiseId = LocationStore((state) => state.franchiseId);

  useEffect(() => {
    if (!resolvedToken && !resolvedApiKey) {
      throw new Error("ZorgoProvider requires a token or NEXT_PUBLIC_ZORGO_API_KEY");
    }
  }, []);
  const [trackingReady, setTrackingReady] = useState(false);
  const [pendingPromo, setPendingPromo] = useState<Promotion | null>(null);

  useEffect(() => {
    CartStore.getState().setOnBestPromoChange((promo) => setPendingPromo(promo));
    // Website orders use method_id 2 so promo platform checks pass.
    // Website orders are always To Go (type_id 2); dine-in is kiosk/POS only.
    CartStore.setState((state) => {
      state.workingOrder.method_id = 2;
      state.workingOrder.type_id = 2;
    });
  }, []);

  useEffect(() => {
    LocationStore.getState().initialize({ apiKey: resolvedApiKey, token: resolvedToken });
    WebsiteCoreStore.getState().initialize({ apiKey: resolvedApiKey, token: resolvedToken, config: configProp });
    registerTokenProvider(() => Promise.resolve(WebsiteCoreStore.getState().token ?? null));
  }, [resolvedApiKey, resolvedToken]);

  // Mount tracking only after franchise ID is resolved so every event is
  // correctly attributed. Fall back after 2 s in case the lookup fails.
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
    PaymentStore.getState().start(resolvedToken ?? resolvedApiKey ?? "");
  }, [selectedLocation]);

  useEffect(() => {
    if (!franchiseId || !selectedLocation) return;
    PromotionStore.getState().getActivePromotions(
      franchiseId,
      selectedLocation.location_id,
      Platforms.Website,
    );
  }, [franchiseId, selectedLocation]);

  const userKey = WebsiteCoreStore((state) => state.getAnonymousId());

  useEffect(() => {
    if (!selectedLocation || !userKey) {
      return;
    };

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
