import { useEffect } from "react";
import useGooglePlacesAutocomplete from "../hooks/useGooglePlaces";
import { useRef } from "react";
import { useCallback } from "react";
import { inputClass } from "../constants";
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";
import { useField, useRegisterField } from "..";
import FieldLabel from "../_components/FieldLabel";
import FieldError from "../_components/FieldError";
import ConditionalRenderer from "../composites/ConditionalRenderer";

export default function LocationField(
    { className,
        showError = true
    }: {
        className?: string
        showError?: boolean
    }) {
    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)

    useRegisterField<string>({
        name: "eventLocation",
        required: true,
        validate: v => String(v).trim() ? null : "Please enter or select a location.",
        defaultValue: "",
    })

    const {
        value,
        setValue,
        error,
        clearError,
        validate
    } = useField<string>("eventLocation")


    useGooglePlacesAutocomplete({
        locationInputRef,
        isApplyingAutocompleteRef,
        setEventLocation: (location) => setValue(location),
    })

    function sanitizeLocation(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    return (
        <>
            <GoogleMapsScript />
            <div className="flex-1">
                <FieldLabel required>Event location</FieldLabel>
                <ConditionalRenderer when={v => showError}>
                    <FieldError name="eventLocation" />
                </ConditionalRenderer>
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
                        setValue(sanitizeLocation(nextValue))
                        clearError()
                    }}
                    onBlur={validate}
                    placeholder="Search for a venue or enter an address…"
                    className={className}
                />
            </div>
        </>
    )
}

