import { MapPin } from "iconoir-react";
import React, { useState } from "react";
import "./locationSelector.css";
import { useLocation } from "@zorgo-website-core";
import type { Location } from "@zorgo/universal/interfaces";

export default function LocationSelector() {
  const [open, setOpen] = useState(false);
  const { locations, selectedLocation, setSelectedLocation } = useLocation();

  // Debug logging
  React.useEffect(() => {
    console.log("[LocationSelector] Locations:", locations);
    console.log("[LocationSelector] Selected location:", selectedLocation);
    console.log("[LocationSelector] Open state:", open);
  }, [locations, selectedLocation, open]);

  return (
    <div>
      <div className={open ? "backdrop" : ""} onClick={() => setOpen(false)} />

      <div className={"locationButton"} onClick={() => setOpen(!open)}>
        <MapPin className="cart" width={32} height={32} strokeWidth={2} />
      </div>

      <div className={open ? "menuOptions open" : "menuOptions"}>
        {locations.map((location: Location, index: number) => {
          return (
            <div
              key={index}
              className={
                selectedLocation?.location_id == location.location_id
                  ? "selectedLocation"
                  : "option"
              }
              onClick={() => {
                setSelectedLocation(location);
                setOpen(false);
              }}
            >
              {location.name}
            </div>
          );
        })}
      </div>
    </div>
  );
}
