// Form/fields/TextField.tsx
import { z } from "zod"
import { TextFieldSchema, TextFieldInput } from "../types"
import FieldLabel from "./FieldLabel"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"

// A textarea's whole point is line breaks, so multiline widens the printable-ASCII
// floor by exactly \n. Without this the single-line rules strip every break as it's
// typed, then reject any that survived a paste.
const allowedRegex = (multiline: boolean) => (multiline ? /^[\n\x20-\x7E]*$/ : /^[\x20-\x7E]*$/)

export function defaultSanitize(raw: string, maxLength: number, multiline = false): string {
    return raw.replace(multiline ? /[^\n\x20-\x7E]/g : /[^\x20-\x7E]/g, "").slice(0, maxLength)
}

// validate input per max length, if the field is required or not, and if there is an
// override validate function provided by the user, for example an email
export function buildValidate(
    required: boolean,
    maxLength: number,
    requiredText: string,
    validateOverride?: (v: string) => string | null, // if user elects their own validate function
    multiline = false
): (v: string) => string | null {
    return (v: string) => {
        if (!v.trim().length) return required ? requiredText : null
        if (validateOverride) return validateOverride(v)
        if (v.length > maxLength) return `Must be ${maxLength} characters or fewer.`
        if (!allowedRegex(multiline).test(v)) return "Only standard characters are allowed."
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
        multiline,
        rows,
    } = TextFieldSchema.parse(raw)

    const sanitize = sanitizeOverride ?? ((r: string) => defaultSanitize(r, maxLength, multiline))
    const validate = buildValidate(required, maxLength, requiredText, validateOverride, multiline)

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
            {multiline ? (
                <textarea
                    name={fieldId}
                    rows={rows}
                    autoComplete={autoCompleteType}
                    placeholder={placeholder}
                    value={value ?? ""}
                    onChange={e => { setValue(sanitize(e.target.value)); clearError() }}
                    onBlur={validateField}
                    data-error={!!error || undefined}
                    className={fieldClassName}
                    disabled={disabled}
                    maxLength={maxLength}
                />
            ) : (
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
            )}
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}