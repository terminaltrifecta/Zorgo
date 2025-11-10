"use client";

import React, { useEffect, useState } from "react";
import AccordionMenu from "../components/Accordion Menu/AccordionMenu";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import { LocationStore } from "@zorgo/shared";

export default function MenuPage() {
  const location = LocationStore((state) => state.selectedLocation);
  const [showLocationPopup, setShowLocationPopup] = useState(false);

  useEffect(() => {
    // Show the location popup on page load
    if (location === null) {
      setShowLocationPopup(true);
    }
  }, [location]);

  return (
    <div className="d-grid">
      <ImageOverlay text="Our Menu" img="/static/assets/about/amigosgrub.jpg" />
      <div className="p-4 gap-y-4 grid">
        <LocationPopup
          show={showLocationPopup}
          onClose={() => setShowLocationPopup(false)}
        />
        <AccordionMenu />
      </div>
    </div>
  );
}
