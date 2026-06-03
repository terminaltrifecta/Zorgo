import { useEffect } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";

export default function GuestQuantityField() {
    const store = useFormStore()
    const value = useStore(store, s => s.values.guestCount)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const fieldError = useStore(store, s => s.fieldErrors.guestCount)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)

    useEffect(() => {
        return registerField({
            name: "guestCount",
            required: true,
            validate: (value) => Number(value) > 0 ? null : "Please enter at least one guest.",
        })
    }, [registerField])

    function sanitizeGuestCount(raw: string): string {
        return raw.replace(/[^0-9]/g, "").slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel required>Number of guests</FieldLabel>
            <FieldError name="guestCount" />
            <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={value ? String(value) : ""}
                maxLength={255}
                onChange={(e) => {
                    const nextValue = sanitizeGuestCount(e.target.value)
                    setValue("guestCount", parseInt(nextValue, 10) || 0)
                    clearError("guestCount")
                }}
                onBlur={() => validateField("guestCount")}
                className={`${inputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
            />
        </div>
    )
}

