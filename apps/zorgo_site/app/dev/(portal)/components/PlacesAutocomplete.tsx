"use client";

import { useEffect, useRef } from "react";
import { setOptions, importLibrary } from "@googlemaps/js-api-loader";

export type PlaceSelection = {
    placeId: string;
    name: string;
    address: string;
};

export function PlacesAutocomplete({
    onSelect,
}: {
    onSelect: (selection: PlaceSelection) => void;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const onSelectRef = useRef(onSelect);
    onSelectRef.current = onSelect;

    useEffect(() => {
        if (!containerRef.current) return;

        setOptions({
            key: process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY!,
            v: "weekly",
        });

        let element: google.maps.places.PlaceAutocompleteElement | null = null;
        let cancelled = false;

        importLibrary("places").then((places) => {
            const container = containerRef.current;
            // Bail if the effect was already cleaned up (React Strict Mode mounts
            // twice in dev) or if an autocomplete element is already present.
            if (cancelled || !container) return;
            if (container.querySelector("gmp-place-autocomplete")) return;

            const { PlaceAutocompleteElement } = places as google.maps.PlacesLibrary;

            element = new PlaceAutocompleteElement({
                includedPrimaryTypes: ["restaurant", "food"],
            });

            container.appendChild(element);

            element.addEventListener("gmp-select", async (event: Event) => {
                const e = event as CustomEvent & { placePrediction: google.maps.places.PlacePrediction };
                const place = e.placePrediction.toPlace();
                await place.fetchFields({ fields: ["id", "displayName", "formattedAddress"] });
                onSelectRef.current({
                    placeId: place.id ?? "",
                    name: place.displayName ?? "",
                    address: place.formattedAddress ?? "",
                });
            });
        });

        return () => {
            cancelled = true;
            if (element && containerRef.current?.contains(element)) {
                containerRef.current.removeChild(element);
            }
        };
    }, []);

    return (
        <div
            ref={containerRef}
            style={{
                "--gmp-input-background-color": "#32323C",
                "--gmp-input-text-color": "#ffffff",
                "--gmp-input-placeholder-text-color": "rgba(255,255,255,0.3)",
                "--gmp-input-border-color": "rgba(255,255,255,0.1)",
                "--gmp-input-border-radius": "0.75rem",
                "--gmp-input-padding": "0.875rem 1rem",
                "--gmp-input-font-size": "0.875rem",
            } as React.CSSProperties}
        />
    );
}
