// Form/fields/TextField.tsx
import { FieldProps } from "../interfaces"
import FieldLabel from "../primitives/FieldLabel"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"
import FieldError from "../components/FieldError"

const ASCII_REGEX = /^[\x20-\x7E]*$/
const MAX_LENGTH = 256

function defaultSanitize(raw: string, maxLength: number): string {
    return raw
        .replace(/[^\x20-\x7E]/g, "")
        .slice(0, maxLength)
}

function buildValidate(
    maxLength: number,
    requiredText: string,
    validateOverride?: (v: string) => string | null
): (v: string) => string | null {
    return (v: string) => {
        if (!v.trim().length) return requiredText   // required check always runs
        if (validateOverride) return validateOverride(v)
        if (v.length > maxLength) return `Must be ${maxLength} characters or fewer.`
        if (!ASCII_REGEX.test(v)) return "Only standard characters are allowed."
        return null
    }
}

export default function TextField({
    fieldId,
    label,
    placeholder,
    initialValue = "",
    required,
    showLabel,
    showError,
    autoCompleteType,
    fieldClassName = "flex-1",
    containerClassName = "flex flex-col",
    fieldLabelClassName: labelClassName = "flex-1",
    fieldErrorClassName: errorClassName = "flex-1",
    fieldAsteriskClassName: asteriskClassName = "text-red-500",
    requiredText = "Required.",
    disabled = false,
    maxLength = MAX_LENGTH,
    validate: validateOverride,
    sanitize: sanitizeOverride,
}: FieldProps<string> & {
    validate?: (v: string) => string | null
    sanitize?: (v: string) => string
    maxLength?: number
}) {
    const sanitize = sanitizeOverride ?? ((raw: string) => defaultSanitize(raw, maxLength))
    const validate = buildValidate(maxLength, requiredText, validateOverride)

    useRegisterField<string>({
        name: fieldId,
        required,
        validate,
        initialValue,
    })

    const { value, setValue, error, clearError, validate: validateField } = useField<string>(fieldId)

    const handleChange = (raw: string) => {
        setValue(sanitize(raw))
        clearError()
    }

    return (
        <div className={containerClassName}>
            {showLabel && (
                <FieldLabel
                    required={required}
                    className={labelClassName}
                    asteriskClassName={asteriskClassName}
                >
                    {label}
                </FieldLabel>
            )}
            <input
                type="text"
                name={fieldId}
                autoComplete={autoCompleteType}
                placeholder={placeholder}
                value={value ?? ""}
                onChange={e => handleChange(e.target.value)}
                onBlur={validateField}
                data-error={!!error || undefined}
                className={fieldClassName}
                disabled={disabled}
                maxLength={maxLength}
            />
            {showError && (
                <FieldError name={fieldId} className={errorClassName} />
            )}
        </div>
    )
}