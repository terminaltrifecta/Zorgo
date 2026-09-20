import React from "react";
import useGooglePlacesAutocomplete from "../hooks/useGooglePlaces";
import { useRef } from "react";
import GoogleMapsScript from "../components/GoogleMapsScript";
import useField from "../hooks/useField";
import TextField from "../fields/TextField";
import { TextFieldSchema } from "../types";
import { z } from "zod";


const LocationFieldSchema = TextFieldSchema.extend({
    fieldId: z.string().default("eventLocation"),
    label: z.string().default("Event location"),
    placeholder: z.string().default("Search for a venue or enter an address…"),
})

export default function LocationField({
    onCoordsResolved,
    ...raw
}: Partial<z.infer<typeof LocationFieldSchema>> & {
    /** Coordinates of a picked Places suggestion (null when Google had none), with the text that was set. */
    onCoordsResolved?: (coords: { lat: number; lng: number } | null, value: string) => void
}) {

    const locationInputRef = useRef<HTMLInputElement>(null)
    const isApplyingAutocompleteRef = useRef(false)

    // props
    const parsed = LocationFieldSchema.parse(raw)
    // expose setValue methods for this specific field id for google autocomplete
    const { setValue, clearError } = useField<string>(parsed.fieldId)


    function sanitizeLocation(raw: string): string {
        return raw.replace(/<[^>]*>/g, "").trimStart().slice(0, 255)
    }

    useGooglePlacesAutocomplete({
        locationInputRef,
        isApplyingAutocompleteRef,
        setEventLocation: (location) => {
            setValue(sanitizeLocation(location))
            clearError()
        },
        onCoordsResolved,
    })

    return (
        <>
            <GoogleMapsScript />
            <TextField
                {...parsed}
                inputRef={locationInputRef}
            />
        </>
    )
}

