"use client"

import { useEffect } from "react"
import { DynamicFormFieldName } from "../Form"
export default function useGooglePlacesAutocomplete({
    locationInputRef,
    isApplyingAutocompleteRef,
    setEventLocation,
    clearError
}: {
    locationInputRef: React.RefObject<HTMLInputElement | null>,
    isApplyingAutocompleteRef: React.RefObject<boolean>,
    setEventLocation: (location: string) => void,
    clearError: (field: DynamicFormFieldName) => void
}) {
    useEffect(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const win = window as any

        function initAutocomplete() {
            if (!locationInputRef.current || !win.google) return
            const autocomplete = new win.google.maps.places.Autocomplete(locationInputRef.current, {
                types: ["establishment", "geocode"],
                componentRestrictions: { country: "us" },
                fields: ["formatted_address", "name"],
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
                if (locationInputRef.current) {
                    locationInputRef.current.value = value
                }
                setEventLocation(value)
                clearError("eventLocation")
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
    }, [clearError, isApplyingAutocompleteRef, locationInputRef, setEventLocation])
}
