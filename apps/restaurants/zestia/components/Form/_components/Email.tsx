import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";

function validateEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default function EmailField() {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()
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
                value={values.email}
                maxLength={255}
                pattern={emailPattern}
                onChange={(e) => { setValue("email", sanitizeEmail(e.target.value)); clearError("email") }}
                onBlur={() => validateField("email")}
                placeholder="jane@example.com"
                className={`${inputClass} ${fieldErrors.email ? "border-zestia-red-500" : ""}`}
            />
        </div>

    )
}

