"use client";

import { useEffect, useState } from "react";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
  Menu,
  type MenuAccordionItemClasses,
  type MenuTheme,
  useCart,
  useLocation,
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
  const locationSelection = useLocation(true);
  const [showLocationPopup, setShowLocationPopup] = useState(false);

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
