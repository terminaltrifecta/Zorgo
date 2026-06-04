// Form/fields/PhoneField.tsx
import TextInput from "../primitives/TextInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"
import FieldError from "../components/FieldError"
import ConditionalRenderer from "../composites/ConditionalRenderer"
import FieldLabel from "../primitives/FieldLabel"

function sanitizePhone(raw: string): string {
    const digits = raw.replace(/\D/g, "")
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    if (digits.length <= 10) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, 10)}`
}

/**
 * @name PhoneField
 * @description A field for entering a phone number. Runs validation against 10-digit phone number.
 * @param phoneClassName - class name for the phone input
 * @param showError - Whether to show the error; defaults to true
 * @param showLabel - Whether to show the label; defaults to true
 * @param label - The label to display; defaults to "Phone number"
 * @param errorClassName - Class name for the error
 * @param outerClassName - Class name for the outer that contain phone input + error display. Only matters if you elect to show the error.
 */
export default function PhoneField({
    phoneClassName,
    showError = true,
    showLabel = true,
    label = "Phone number",
    errorClassName,
    outerClassName
}: {
    phoneClassName?: string,
    showError?: boolean,
    showLabel?: boolean,
    errorClassName?: string,
    outerClassName?: string,
    label?: string
}) {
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
        <div>
            <ConditionalRenderer when={v => showLabel}>
                <FieldLabel required>{label}</FieldLabel>
            </ConditionalRenderer>
            <ConditionalRenderer when={v => showError}>
                <div className={outerClassName}>
                    <FieldError name="phone" className={errorClassName} />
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
                        className={phoneClassName}
                    />
                </div>
            </ConditionalRenderer>

            <ConditionalRenderer when={v => !showError}>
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
                    className={phoneClassName}
                />
            </ConditionalRenderer>
        </div>
    )
}