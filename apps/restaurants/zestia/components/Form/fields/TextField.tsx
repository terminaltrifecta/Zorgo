// Form/fields/TextField.tsx
import { z } from "zod"
import { TextFieldSchema, TextFieldInput } from "../interfaces"
import FieldLabel from "../primitives/FieldLabel"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"

const ASCII_REGEX = /^[\x20-\x7E]*$/

function defaultSanitize(raw: string, maxLength: number): string {
    return raw.replace(/[^\x20-\x7E]/g, "").slice(0, maxLength)
}

// validate input per max length, if the field is required or not, and if there is an
// override validate function provided by the user, for example an email
function buildValidate(
    required: boolean,
    maxLength: number,
    requiredText: string,
    validateOverride?: (v: string) => string | null // if user elects their own validate function
): (v: string) => string | null {
    return (v: string) => {
        if (!v.trim().length) return required ? requiredText : null
        if (validateOverride) return validateOverride(v)
        if (v.length > maxLength) return `Must be ${maxLength} characters or fewer.`
        if (!ASCII_REGEX.test(v)) return "Only standard characters are allowed."
        return null
    }
}

export default function TextField(raw: TextFieldInput) {

    const { inputRef } = raw

    const {
        fieldId,
        label,
        placeholder,
        initialValue,
        required,
        showLabel,
        showError,
        autoCompleteType,
        fieldClassName,
        containerClassName,
        fieldLabelClassName,
        fieldErrorClassName,
        fieldAsteriskClassName,
        requiredText,
        disabled,
        maxLength,
        validate: validateOverride,
        sanitize: sanitizeOverride,
        inputType,
        min,
        max,
    } = TextFieldSchema.parse(raw)

    const sanitize = sanitizeOverride ?? ((r: string) => defaultSanitize(r, maxLength))
    const validate = buildValidate(required, maxLength, requiredText, validateOverride)

    useRegisterField<string>({ name: fieldId, required, validate, initialValue: initialValue as string })
    const { value, setValue, error, clearError, validate: validateField } = useField<string>(fieldId)

    return (
        <div className={containerClassName}>
            {showLabel && (
                <FieldLabel
                    required={required}
                    className={fieldLabelClassName}
                    asteriskClassName={fieldAsteriskClassName}
                >
                    {label}
                </FieldLabel>
            )}
            <input
                type={inputType}
                ref={inputRef}
                name={fieldId}
                autoComplete={autoCompleteType}
                placeholder={placeholder}
                value={value ?? ""}
                onChange={e => { setValue(sanitize(e.target.value)); clearError() }}
                onBlur={validateField}
                data-error={!!error || undefined}
                className={fieldClassName}
                disabled={disabled}
                maxLength={maxLength}
                min={min}
                max={max}
            />
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}