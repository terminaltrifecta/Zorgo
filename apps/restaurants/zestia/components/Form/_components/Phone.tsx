import { useEffect } from "react"
import { useFormStore } from "@zorgo/universal/store/FormStore"
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import { useStore } from "zustand";

function validatePhone(phone: string) {
    return phone.replace(/\D/g, "").length >= 10
}

function sanitizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, "")
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
}


export default function PhoneField() {
    const store = useFormStore()
    const value = useStore(store, s => s.values.phone)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const fieldError = useStore(store, s => s.fieldErrors.phone)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)

    useEffect(() => {
        return registerField({
            name: "phone",
            required: true,
            validate: (value) => validatePhone(String(value)) ? null : "Please enter a valid 10-digit phone number.",
        })
    }, [registerField])


    return (
        <div className="flex-1">
            <FieldLabel required>Phone</FieldLabel>
            <FieldError name="phone" />
            <input
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                value={value}
                maxLength={255}
                onChange={(e) => { setValue("phone", sanitizePhone(e.target.value)); clearError("phone") }}
                onBlur={() => validateField("phone")}
                placeholder="(586) 313-2480"
                className={`${inputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
            />
        </div>

    )
}

