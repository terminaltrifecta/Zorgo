import { useEffect } from "react";
import useGooglePlacesAutocomplete from "../hooks/useGooglePlaces";
import { useRef } from "react";
import { useCallback } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";

export default function LocationField() {
    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)

    const store = useFormStore()
    const value = useStore(store, s => s.values.eventLocation)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const fieldError = useStore(store, s => s.fieldErrors.eventLocation)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)

    useEffect(() => {
        return registerField({
            name: "eventLocation",
            required: true,
            validate: (value) => String(value).trim() ? null : "Please enter or select a location.",
        })
    }, [registerField])

    useGooglePlacesAutocomplete({
        locationInputRef,
        isApplyingAutocompleteRef,
        setEventLocation: (location) => setValue("eventLocation", location),
        clearError: () => clearError("eventLocation"),
    })

    function sanitizeLocation(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <>
            <GoogleMapsScript />
            <div className="flex-1">
                <FieldLabel required>Event location</FieldLabel>
                <FieldError name="eventLocation" />
                <input
                    ref={locationInputRef}
                    type="text"
                    name="street-address"
                    autoComplete="street-address"
                    autoCapitalize="words"
                    value={value}
                    maxLength={255}
                    onChange={(e) => {
                        const nextValue = isApplyingAutocompleteRef.current
                            ? (locationInputRef.current?.value ?? e.target.value)
                            : e.target.value
                        setValue("eventLocation", sanitizeLocation(nextValue))
                        clearError("eventLocation")
                    }}
                    onBlur={() => validateField("eventLocation")}
                    placeholder="Search for a venue or enter an address…"
                    className={`${inputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
                />
            </div>
        </>
    )
}

