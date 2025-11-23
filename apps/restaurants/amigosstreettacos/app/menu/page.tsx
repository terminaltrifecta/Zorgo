"use client";

import React, { useState } from "react";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import ItemCustomizationModal from "../components/ItemCustomizationModal";
import { Menu } from "@zorgo/website-core";
import { useCart } from "@zorgo/website-core";
import { useLocationSelection } from "@zorgo/website-core";
import type { MenuItem } from "@zorgo/universal/interfaces";

export default function MenuPage() {
  const { addItem } = useCart();
  const locationSelection = useLocationSelection(true);
  const [showLocationPopup, setShowLocationPopup] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [isCustomizationModalOpen, setIsCustomizationModalOpen] = useState(false);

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
      <ImageOverlay text="Our Menu" img="/static/assets/about/amigosgrub.jpg" />
      <div className="p-4 gap-y-4 grid">
        <LocationPopup
          show={showLocationPopup}
          onClose={() => setShowLocationPopup(false)}
        />
        <ItemCustomizationModal
          item={selectedItem}
          isOpen={isCustomizationModalOpen}
          onClose={() => {
            setIsCustomizationModalOpen(false);
            setSelectedItem(null);
          }}
          onAddToCart={addItem}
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
