import useGooglePlacesAutocomplete from "../hooks/useGooglePlaces";
import { useRef } from "react";
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript";
import { FieldLabel, useField, useRegisterField } from "..";
import ConditionalRenderer from "../composites/ConditionalRenderer";
import FieldError from "../components/FieldError";

export default function LocationField(
    {
        className,
        label = "Delivery address",
        showError = true,
        showLabel = true
    }: {
        className?: string
        label?: string
        showError?: boolean
        showLabel?: boolean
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
                <ConditionalRenderer when={v => showLabel}>
                    <FieldLabel required>{label}</FieldLabel>
                </ConditionalRenderer>
                <ConditionalRenderer when={v => showError}>
                    <FieldError name="deliveryAddress" />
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

