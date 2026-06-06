import useGooglePlacesAutocomplete from "../hooks/useGooglePlaces";
import { useRef } from "react";
import GoogleMapsScript from "@/app/food-truck/components/GoogleMapsScript";
import { FieldLabel, useField, useRegisterField } from "..";
import ConditionalRenderer from "../composites/ConditionalRenderer";
import FieldError from "../components/FieldError";
import TextField from "./TextField";
import { fieldDefaults } from "../interfaces";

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
        initialValue: "",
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
            <TextField
                {...fieldDefaults}
                fieldId="eventLocation"
                label="Event location"
                placeholder="Search for a venue or enter an address…"
            />
        </>
    )
}

