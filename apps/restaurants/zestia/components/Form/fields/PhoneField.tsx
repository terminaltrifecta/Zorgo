// Form/fields/PhoneField.tsx
import TextField from "./TextField"
import { FieldProps } from "../interfaces"

function digitsOnly(v: string) {
    return v.replace(/\D/g, "")
}

function validatePhone(v: string): string | null {
    const digits = digitsOnly(v)
    const isTen = /^\d{10}$/.test(digits)
    const isElevenWithUSCode = /^1\d{10}$/.test(digits)
    return isTen || isElevenWithUSCode
        ? null
        : "Please enter a valid 10-digit phone number."
}

function sanitizePhone(raw: string): string {
    let digits = digitsOnly(raw)

    // Optional leading US country code
    if (digits.startsWith("1") && digits.length > 10) {
        digits = digits.slice(0, 11)
        const local = digits.slice(1) // 10-digit national number
        return `+1 (${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6, 10)}`
    }

    digits = digits.slice(0, 10)
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

export default function PhoneField({
    fieldClassName,
    required = true,
    showLabel = true,
    showError = true,
    containerClassName = "flex flex-col",
    fieldLabelClassName = "flex-1",
    fieldErrorClassName = "flex-1",
    disabled = false,
    label = "Phone number",
    initialValue = "",
    placeholder = "(586) 313-2480",
}: FieldProps<string>) {
    return (
        <TextField
            fieldId="phone"
            required={required}
            showLabel={showLabel}
            showError={showError}
            containerClassName={containerClassName}
            fieldLabelClassName={fieldLabelClassName}
            fieldErrorClassName={fieldErrorClassName}
            disabled={disabled}
            autoCompleteType="tel"
            label={label}
            placeholder={placeholder}
            fieldAsteriskClassName="text-red-500"
            fieldClassName={fieldClassName}
            initialValue={initialValue}
            validate={validatePhone}
            sanitize={sanitizePhone}
        />
    )
}