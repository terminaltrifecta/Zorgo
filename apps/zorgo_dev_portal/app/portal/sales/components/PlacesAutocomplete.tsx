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
    initialValue,
}: {
    onSelect: (selection: PlaceSelection) => void;
    initialValue?: string;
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

        const getCoords = () =>
            new Promise<GeolocationCoordinates | null>((resolve) => {
                if (!navigator.geolocation) return resolve(null);
                navigator.geolocation.getCurrentPosition(
                    (p) => resolve(p.coords),
                    () => resolve(null),
                    { timeout: 3000 },
                );
            });

        Promise.all([importLibrary("places"), getCoords()]).then(([places, coords]) => {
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

            // The input is in a closed Shadow DOM and can't be reached, but the host
            // <gmp-place-autocomplete> element is styleable like any element. border-radius
            // rounds its background and border on its own — no overflow-hidden, which would
            // clip the predictions dropdown that renders inside this element.
            element.className =
                "block w-full rounded-2xl border border-white/15 bg-lighterBg transition-colors focus-within:border-white/30";

            container.appendChild(element);

            if (initialValue) element.value = initialValue;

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

    // Styling is applied to the host <gmp-place-autocomplete> element in the effect
    // above (its input lives in a closed Shadow DOM and can't be styled from here).
    return <div ref={containerRef} className="w-full" />;
}
