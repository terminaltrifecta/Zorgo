"use client";

import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { MapPin } from "iconoir-react";
import Button from "../Button";
import { useLocation } from "@zorgo-website-core";
import type { Location } from "@zorgo-website-core";

interface LocationPopupProps {
  show: boolean;
  /** Optional; runs after a location is chosen (visibility is usually tied to store via `show`). */
  onClose?: () => void;
}

const LocationPopup: React.FC<LocationPopupProps> = ({ show, onClose }) => {
  const { locations, setSelectedLocation } = useLocation();
  const [mounted, setMounted] = useState(false);
  const titleId = useId();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!show) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [show]);

  if (!show || !mounted) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#d8c2a5]/20 bg-[#262524] shadow-[0_8px_40px_rgba(0,0,0,0.45)]">
        <header className="flex items-center justify-center gap-3 border-b border-[#d8c2a5]/15 px-5 py-4">
          <h2
            id={titleId}
            className="text-center font-[family-name:var(--font-body),cursive] text-2xl font-bold tracking-wide text-white"
          >
            Select Location
          </h2>
          <MapPin
            className="shrink-0 text-brandRed"
            width={32}
            height={32}
            strokeWidth={2}
            aria-hidden
          />
        </header>
        <div className="max-h-[min(60vh,24rem)] overflow-y-auto px-5 py-4">
          <div className="flex flex-col gap-2">
            {locations.map((location: Location, index: number) => (
              <Button
                key={index}
                variant="red"
                onClick={() => {
                  setSelectedLocation(location);
                  onClose?.();
                }}
              >
                <div className="flex items-center justify-center p-2 text-sm lg:text-lg">
                  {location.name}
                </div>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default LocationPopup;
