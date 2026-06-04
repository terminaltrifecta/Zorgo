// Form/fields/PhoneField.tsx
import TextInput from "../primitives/TextInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"

function sanitizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, "")
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
}

export default function PhoneField({ className }: { className?: string }) {
    useRegisterField<string>({
        name: "phone",
        required: true,
        validate: v => /^\d{10}$/.test(v.replace(/\D/g, ""))
            ? null
            : "Please enter a valid 10-digit phone number.",
        defaultValue: "",
    })

    const { value, setValue, error, clearError, validate } = useField<string>("phone")

    return (
        <TextInput
            name="phone"
            autoComplete="tel"
            inputMode="tel"
            placeholder="(586) 313-2480"
            maxLength={14}
            value={value ?? ""}
            onChange={v => { setValue(sanitizePhone(v)); clearError() }}
            onBlur={validate}
            hasError={!!error}
            className={className}
        />
    )
}