"use client"
import { useEffect } from "react"

export default function useGooglePlacesAutocomplete({
    locationInputRef,
    isApplyingAutocompleteRef,
    setEventLocation,
    onCoordsResolved,
}: {
    locationInputRef: React.RefObject<HTMLInputElement | null>
    isApplyingAutocompleteRef: React.RefObject<boolean>
    setEventLocation: (location: string) => void
    /** Fires before setEventLocation so a consumer can pair the coords with the value that lands. */
    onCoordsResolved?: (coords: { lat: number; lng: number } | null, value: string) => void
}) {
    useEffect(() => {
        const win = window as any

        function initAutocomplete() {
            if (!locationInputRef.current || !win.google) return

            const autocomplete = new win.google.maps.places.Autocomplete(locationInputRef.current, {
                types: ["establishment", "geocode"],
                componentRestrictions: { country: "us" },
                fields: ["formatted_address", "name", "geometry"],
            })

            autocomplete.addListener("place_changed", () => {
                const place = autocomplete.getPlace()
                const formattedAddress = place.formatted_address?.trim() ?? ""
                const placeName = place.name?.trim() ?? ""
                const normalizedPlaceName = placeName.toLowerCase()
                const normalizedAddress = formattedAddress.toLowerCase()
                const value =
                    placeName && formattedAddress && !normalizedAddress.startsWith(normalizedPlaceName)
                        ? `${placeName}, ${formattedAddress}`
                        : formattedAddress || placeName

                isApplyingAutocompleteRef.current = true
                if (locationInputRef.current) locationInputRef.current.value = value
                const loc = place.geometry?.location
                onCoordsResolved?.(loc ? { lat: loc.lat(), lng: loc.lng() } : null, value)
                setEventLocation(value)

                requestAnimationFrame(() => {
                    isApplyingAutocompleteRef.current = false
                })
            })
        }

        if (win.google) {
            initAutocomplete()
        } else {
            window.addEventListener("google-maps-loaded", initAutocomplete, { once: true })
        }
    }, [isApplyingAutocompleteRef, locationInputRef, setEventLocation, onCoordsResolved])
}