import { useEffect } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";

function validateEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default function EmailField() {
    const store = useFormStore()
    const value = useStore(store, s => s.values.email)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const fieldError = useStore(store, s => s.fieldErrors.email)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)
    const emailPattern = "^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$"

    useEffect(() => {
        return registerField({
            name: "email",
            required: true,
            validate: (value) => validateEmail(String(value)) ? null : "Please enter a valid email address.",
        })
    }, [registerField])

    function sanitizeEmail(raw: string): string {
        return raw.toLowerCase().trim().replace(/[^a-z0-9@._+\-]/g, "").slice(0, 255)
    }

    return (
        <div className="flex-1">
            <FieldLabel required>Email</FieldLabel>
            <FieldError name="email" />
            <input
                type="email"
                name="email"
                autoComplete="email"
                inputMode="email"
                autoCapitalize="off"
                autoCorrect="off"
                value={value}
                maxLength={255}
                pattern={emailPattern}
                onChange={(e) => { setValue("email", sanitizeEmail(e.target.value)); clearError("email") }}
                onBlur={() => validateField("email")}
                placeholder="jane@example.com"
                className={`${inputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
            />
        </div>

    )
}

