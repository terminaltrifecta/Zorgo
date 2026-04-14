"use client";

import React, { useState } from "react";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import {
  Menu,
  useCart,
  useLocation,
} from "@zorgo-website-core";

export default function MenuPage() {
  const { addItem } = useCart();
  const locationSelection = useLocation(true);
  const [showLocationPopup, setShowLocationPopup] = useState(false);

  // Show location popup when location is required but not selected
  React.useEffect(() => {
    if (locationSelection.shouldShowLocationModal) {
      setShowLocationPopup(true);
    }
  }, [locationSelection.shouldShowLocationModal]);

  return (
    <div className="d-grid">
      <ImageOverlay text="Our Menu" img="/static/assets/IMG_6050.jpg" />
      <div className="p-4 gap-y-4 grid">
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
        />
      </div>
    </div>
  );
}
