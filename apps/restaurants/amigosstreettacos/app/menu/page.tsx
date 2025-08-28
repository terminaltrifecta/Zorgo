"use client";

import React, { useEffect, useState } from "react";
import AccordionMenu from "../components/Accordion Menu/AccordionMenu";
import ImageOverlay from "../components/ImageOverlay/ImageOverlay";
import { useAppSelector } from "@/lib/hooks";
import { RootState } from "@/lib/store";
import LocationPopup from "../components/LocationPopup/LocationPopup";
import { useAppDispatch } from "@/lib/hooks";
import { initializeMenu } from "../utils/menuUtils";

export default function MenuPage() {
  const location = useAppSelector((state: RootState) => state.location.selectedLocation);
  const [showLocationPopup, setShowLocationPopup] = useState(false);
  const dispatch = useAppDispatch();
  const menu = useAppSelector((state: RootState) => state.menu);

  useEffect(() => {
    // Show the location popup on page load
    if (location === null) {
      setShowLocationPopup(true);
      initializeMenu(dispatch);
    }
  }, [location, dispatch]);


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
