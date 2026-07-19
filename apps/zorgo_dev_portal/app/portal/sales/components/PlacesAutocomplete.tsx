"use client";

import { useEffect, useRef } from "react";
import { importLibrary } from "@googlemaps/js-api-loader";
import type { Place } from "@zorgo";
import { initializeMaps, getCurrentPosition } from "@/lib/googleMaps";

export type PlaceSelection = Place;

export function PlacesAutocomplete({
    onSelect,
    onClear,
    initialValue,
}: {
    onSelect: (selection: PlaceSelection) => void;
    onClear?: () => void;
    initialValue?: string;
}) {
    const containerRef = useRef<HTMLDivElement>(null);
    const onSelectRef = useRef(onSelect);
    onSelectRef.current = onSelect;
    const onClearRef = useRef(onClear);
    onClearRef.current = onClear;

    useEffect(() => {
        if (!containerRef.current) return;

        initializeMaps();

        let element: google.maps.places.PlaceAutocompleteElement | null = null;
        let cancelled = false;

        Promise.all([importLibrary("places"), getCurrentPosition()]).then(([places, coords]) => {
            const container = containerRef.current;
            // Bail if the effect was already cleaned up (React Strict Mode mounts
            // twice in dev) or if an autocomplete element is already present.
            if (cancelled || !container) return;
            if (container.querySelector("gmp-place-autocomplete")) return;

            const { PlaceAutocompleteElement } = places as google.maps.PlacesLibrary;

            element = new PlaceAutocompleteElement({
                includedPrimaryTypes: ["restaurant", "food"],
                ...(coords && { locationBias: { lat: coords.latitude, lng: coords.longitude } }),
            });

            element.className =
                "w-full h-10 rounded-full border border-transparent bg-white/5 px-1 transition-colors ";
            element.placeholder = "Search a specific restaurant…";

            container.appendChild(element);

            if (initialValue) element.value = initialValue;

            element.addEventListener("gmp-select", async (event: Event) => {
                const e = event as CustomEvent & { placePrediction: google.maps.places.PlacePrediction };
                const place = e.placePrediction.toPlace();
                await place.fetchFields({ fields: ["id", "displayName", "formattedAddress", "location"] });
                onSelectRef.current({
                    place_id: place.id ?? "",
                    name: place.displayName ?? "",
                    address: place.formattedAddress ?? "",
                    lat: place.location?.lat() ?? 0,
                    lng: place.location?.lng() ?? 0,
                });
            });

            // The shadow-DOM input's native `input` event is composed, so it bubbles
            // past the closed shadow root onto the host — any edit after a selection
            // (including clearing the field) invalidates that selection.
            element.addEventListener("input", () => onClearRef.current?.());
        });

        return () => {
            cancelled = true;
            if (element && containerRef.current?.contains(element)) {
                containerRef.current.removeChild(element);
            }
        };
    }, []);

    // Styling is applied to the host <gmp-place-autocomplete> element in the effect
    // above (its input lives in a closed Shadow DOM and can't be styled from here).
    // Blended/unobtrusive until engaged: fixed width by default, widens on focus.
    return <div ref={containerRef} className="w-96 shrink-0"/>;
}
