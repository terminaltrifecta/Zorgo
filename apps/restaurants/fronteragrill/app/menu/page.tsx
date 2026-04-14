"use client";

import { useEffect, useState } from "react";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
  Menu,
  type MenuAccordionItemClasses,
  type MenuTheme,
  useCart,
  useLocation,
  usePromotions,
  getPromotionDescription,
} from "@zorgo-website-core";

const FRONTERA_MENU_THEME: MenuTheme = {
  background: "#1d1d1e",
  cardBackground: "transparent",
  textPrimary: "#f7ead7",
  textSecondary: "rgba(247, 234, 215, 0.68)",
  border: "rgba(216, 194, 165, 0.18)",
  accent: "#e8634d",
  accentText: "#ffffff",
  modalBackground: "#1d1d1e",
  controlBackground: "#2a2826",
  controlBorder: "rgba(216, 194, 165, 0.25)",
};

const FRONTERA_MENU_ACCORDION_ITEM_CLASSES: MenuAccordionItemClasses = {
  base: "mb-2 overflow-hidden rounded-xl border border-[#d8c2a5]/15 bg-[#262524] shadow-[0_4px_18px_rgba(0,0,0,0.28)]",
  trigger:
    "px-4 py-4 text-left transition-colors hover:bg-white/[0.04] data-[open=true]:bg-black/25",
  title:
    "!font-[family-name:var(--font-display),fantasy] py-1 text-left text-xl font-normal leading-snug tracking-wide text-fronteraWhite",
  indicator: "text-fronteraWhite/60",
  content: "border-t border-[#d8c2a5]/10 bg-fronteraBlack px-0 pb-2 pt-1",
};

export default function MenuPage() {
  const { addItem } = useCart();
  const { activePromotions, applyPromo, appliedPromo, discountAmount } =
    usePromotions();
  const locationSelection = useLocation(true);
  const [showLocationPopup, setShowLocationPopup] = useState(false);

  const automaticPromotions = activePromotions.filter(
    (promo) => promo.is_automatic
  );
  const manualPromotions = activePromotions.filter(
    (promo) => !promo.is_automatic
  );

  useEffect(() => {
    if (locationSelection.shouldShowLocationModal) {
      setShowLocationPopup(true);
    }
  }, [locationSelection.shouldShowLocationModal]);

  return (
    <div className="min-h-screen bg-fronteraBlack">
      <div className="content-container space-y-8 py-10 text-left font-[family-name:var(--font-body),cursive] text-fronteraWhite">
        <LocationPopup
          show={showLocationPopup}
          onClose={() => setShowLocationPopup(false)}
        />

        <h1 className="text-2xl font-[800] leading-loose text-fronteraRed-400">
          Menu
        </h1>

        {automaticPromotions.length > 0 && (
          <section className="space-y-3 text-left">
            <h2 className="font-[family-name:var(--font-display),fantasy] text-lg text-fronteraRed-400">
              Current promotions
            </h2>
            <ul className="space-y-3">
              {automaticPromotions.map((promo) => {
                const isApplied = appliedPromo?.id === promo.id;
                return (
                  <li
                    key={promo.id}
                    className={`rounded-lg border-l-4 py-3 pl-4 pr-3 text-left ${
                      isApplied
                        ? "border-fronteraRed-400 bg-[#2c2624]"
                        : "border-[#d8c2a5]/35 bg-[#262524]"
                    }`}
                  >
                    <p className="font-semibold text-fronteraWhite">
                      {promo.name}
                      {isApplied && (
                        <span className="ml-2 text-xs font-medium text-fronteraWhite/70">
                          Applied
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-fronteraWhite/75">
                      {getPromotionDescription(promo)}
                    </p>
                    {isApplied && discountAmount > 0 && (
                      <p className="mt-2 text-sm font-medium text-fronteraRed-300">
                        Discount: −${(discountAmount / 100).toFixed(2)}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {manualPromotions.length > 0 && (
          <section className="space-y-3 text-left">
            <h2 className="font-[family-name:var(--font-display),fantasy] text-lg text-fronteraRed-400">
              Promo codes
            </h2>
            <ul className="space-y-3">
              {manualPromotions.map((promo) => (
                <li
                  key={promo.id}
                  className="rounded-lg border-l-4 border-[#d8c2a5]/35 bg-[#262524] py-3 pl-4 pr-3 text-left"
                >
                  <p className="font-semibold text-fronteraWhite">{promo.name}</p>
                  <p className="mt-1 text-sm leading-relaxed text-fronteraWhite/75">
                    {getPromotionDescription(promo)}
                  </p>
                  <div className="mt-3 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <code className="rounded border border-fronteraWhite/15 bg-fronteraBlack/40 px-2 py-1 text-xs text-fronteraWhite/90">
                      {promo.promo_code}
                    </code>
                    <button
                      type="button"
                      className={`rounded-md px-3 py-1.5 text-sm font-semibold transition-colors ${
                        appliedPromo?.id === promo.id
                          ? "cursor-default bg-fronteraWhite/10 text-fronteraWhite/80"
                          : "bg-fronteraRed-400 text-fronteraWhite hover:bg-fronteraRed-500"
                      }`}
                      onClick={() => applyPromo(promo.promo_code!)}
                      disabled={appliedPromo?.id === promo.id}
                    >
                      {appliedPromo?.id === promo.id ? "Applied" : "Apply to order"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <Menu
          displayType="accordion"
          onAddToCart={addItem}
          onLocationSelect={() => setShowLocationPopup(true)}
          showPrices={true}
          showDescription={true}
          requireLocation={true}
          itemLinkPrefix="/menu"
          theme={FRONTERA_MENU_THEME}
          accordionItemClasses={FRONTERA_MENU_ACCORDION_ITEM_CLASSES}
          className="font-[family-name:var(--font-body),cursive] [&_button]:text-left"
        />
      </div>
    </div>
  );
}
