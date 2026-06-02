import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import useGooglePlacesAutocomplete from "../hooks/useGooglePlaces";
import { useRef } from "react";
import { useCallback } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript";

export default function LocationField() {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()
    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)
    const setEventLocation = useCallback((location: string) => {
        setValue("eventLocation", location)
    }, [setValue])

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
        setEventLocation,
        clearError,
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
                    value={values.eventLocation}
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
                    className={`${inputClass} ${fieldErrors.eventLocation ? "border-zestia-red-500" : ""}`}
                />
            </div>
        </>
    )
}

