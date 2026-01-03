"use client";

import React, { useState } from "react";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
  Menu,
  useCart,
  useLocationSelection,
  usePromotions,
  ItemCustomizationModal,
} from "@zorgo-website-core";
import Modal from "../components/Modal";
import NumberInput from "../components/numberInput/numberInput";
import type { MenuItem } from "@zorgo/universal/interfaces";

export default function MenuPage() {
  const { addItem } = useCart();
  const { activePromotions, applyPromo, appliedPromo } = usePromotions();
  const locationSelection = useLocationSelection(true);
  const [showLocationPopup, setShowLocationPopup] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [isCustomizationModalOpen, setIsCustomizationModalOpen] =
    useState(false);

  // Show location popup when location is required but not selected
  React.useEffect(() => {
    if (locationSelection.shouldShowModal) {
      setShowLocationPopup(true);
    }
  }, [locationSelection.shouldShowModal]);

  const handleItemCustomize = (item: MenuItem) => {
    setSelectedItem(item);
    setIsCustomizationModalOpen(true);
  };

  return (
    <div className="d-grid">
      <ImageOverlay text="Our Menu" img="/static/assets/IMG_6050.jpg" />
      <div className="p-4 gap-y-4 grid">
        <LocationPopup
          show={showLocationPopup}
          onClose={() => setShowLocationPopup(false)}
        />

        {activePromotions.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
            <h3 className="text-lg font-bold text-amber-800 mb-2">
              Current Promotions
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {activePromotions.map((promo) => (
                <div
                  key={promo.id}
                  className="flex justify-between items-center bg-white p-3 rounded-lg border border-amber-100 shadow-sm"
                >
                  <div>
                    <div className="font-semibold text-amber-900">
                      {promo.name}
                    </div>
                    {promo.description && (
                      <div className="text-xs text-amber-700 mt-1">
                        {promo.description}
                      </div>
                    )}
                  </div>
                  {promo.promo_code && (
                    <div className="flex flex-col gap-1 items-end">
                      <div className="text-xs font-mono bg-amber-100 text-amber-800 px-2 py-1 rounded">
                        {promo.promo_code}
                      </div>
                      <button
                        className={`text-xs px-2 py-1 rounded transition-colors ${
                          appliedPromo?.id === promo.id
                            ? "bg-green-100 text-green-700 font-medium cursor-default"
                            : "bg-amber-500 text-white hover:bg-amber-600"
                        }`}
                        onClick={() => applyPromo(promo.promo_code!)}
                        disabled={appliedPromo?.id === promo.id}
                      >
                        {appliedPromo?.id === promo.id
                          ? "Applied"
                          : "Apply to Order"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <ItemCustomizationModal
          item={selectedItem}
          isOpen={isCustomizationModalOpen}
          onClose={() => {
            setIsCustomizationModalOpen(false);
            setSelectedItem(null);
          }}
          onAddToCart={addItem}
          Modal={Modal}
          NumberInput={NumberInput}
        />
        <Menu
          displayType="accordion"
          onAddToCart={addItem}
          onItemCustomize={handleItemCustomize}
          onLocationSelect={() => setShowLocationPopup(true)}
          showPrices={true}
          showDescription={true}
          requireLocation={true}
        />
      </div>
    </div>
  );
}
