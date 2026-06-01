import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";

export default function GuestQuantityField() {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()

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
                value={values.guestCount ? String(values.guestCount) : ""}
                maxLength={255}
                onChange={(e) => {
                    const nextValue = sanitizeGuestCount(e.target.value)
                    setValue("guestCount", parseInt(nextValue, 10) || 0)
                    clearError("guestCount")
                }}
                onBlur={() => validateField("guestCount")}
                className={`${inputClass} ${fieldErrors.guestCount ? "border-zestia-red-500" : ""}`}
            />
        </div>
    )
}

