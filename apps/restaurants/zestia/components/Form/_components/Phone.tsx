// Form/_components/Phone.tsx

import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { inputClass } from "../constants";
import useRegisterField from "../hooks/useRegisterField";
import useForm from "../hooks/useForm";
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
    const {
        currentValue,
        setValue,
        clearError,
        currentError,
        validateField,
    } = useForm({ fieldName: "phone" })

    useRegisterField({
        fieldName: "phone",
        required: true,
        validate: (value) => validatePhone(String(value)) ? null : "Please enter a valid 10-digit phone number.",
    })


    return (
        <div className="flex-1">
            <FieldLabel required>Phone</FieldLabel>
            <FieldError name="phone" />
            <input
                type="tel"
                name="phone"
                autoComplete="tel"
                inputMode="tel"
                value={currentValue}
                maxLength={255}
                onChange={(e) => { setValue(sanitizePhone(e.target.value)); clearError() }}
                onBlur={() => validateField()}
                placeholder="(586) 313-2480"
                className={`${inputClass} ${currentError ? "border-zestia-red-500" : ""}`}
            />
        </div>

    )
}

