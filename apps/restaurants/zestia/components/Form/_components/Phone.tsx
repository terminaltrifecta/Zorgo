import { useEffect } from "react"
import { useDynamicForm } from "../Form"
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";

export function validatePhone(phone: string) {
    return phone.replace(/\D/g, "").length >= 10
}

export default function PhoneField() {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()

    useEffect(() => {
        return registerField({
            name: "phone",
            required: true,
            validate: (value) => validatePhone(String(value)) ? null : "Please enter a valid 10-digit phone number.",
        })
    }, [registerField])

    function sanitizePhone(raw: string): string {
        const digits = raw.replace(/\D/g, "")
        if (digits.length <= 3) return digits
        if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
        if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
        return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
    }

    return (
        <div className="flex-1">
            <FieldLabel required>Phone</FieldLabel>
            <FieldError name="phone" />
            <input
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                value={values.phone}
                maxLength={255}
                onChange={(e) => { setValue("phone", sanitizePhone(e.target.value)); clearError("phone") }}
                onBlur={() => validateField("phone")}
                placeholder="(586) 313-2480"
                className={`${inputClass} ${fieldErrors.phone ? "border-zestia-red-500" : ""}`}
            />
        </div>

    )
}

