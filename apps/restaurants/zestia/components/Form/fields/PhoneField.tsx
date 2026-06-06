// Form/fields/PhoneField.tsx
import TextField from "./TextField"
import { FieldProps } from "../interfaces"

function sanitizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, "").slice(0, 10)  // strip and cap first
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
}

function validatePhone(v: string): string | null {
    return /^\d{10}$/.test(v.replace(/\D/g, ""))
        ? null
        : "Please enter a valid 10-digit phone number."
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