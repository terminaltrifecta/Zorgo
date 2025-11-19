"use client";

import React, { useEffect, useState } from "react";
import AccordionMenu from "../components/Accordion Menu/AccordionMenu";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import { LocationStore } from "@zorgo";

export default function MenuPage() {
  const location = LocationStore((state) => state.selectedLocation);
  const [showLocationPopup, setShowLocationPopup] = useState(false);

  useEffect(() => {
    if (location === null) {
      console.log("location is null, showing location popup");
      setShowLocationPopup(true);
    }
    console.log("location is not null, not showing location popup");
    console.log("location", location);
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
