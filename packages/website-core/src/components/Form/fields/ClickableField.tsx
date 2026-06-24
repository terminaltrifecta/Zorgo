// Form/fields/ClickableField.tsx
import React from "react"
import { ClickableSchema, ClickableInput } from "../types"
import FieldLabel from "./FieldLabel"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"

export default function ClickableField(raw: ClickableInput) {
    const {
        fieldId, label, required, showLabel, showError,
        containerClassName, fieldLabelClassName, fieldErrorClassName,
        fieldAsteriskClassName, requiredText, disabled,
        options, minSelections, maxSelections, initialValue,
        tooFewText, tooManyText,
        optionClassName, optionActiveClassName,
        optionLabelClassName, optionActiveLabelClassName,
        optionSublabelClassName, inputClassName,
    } = ClickableSchema.parse(raw)

    const isSingle = maxSelections === 1
    const isOptionalSingle = isSingle && minSelections === 0

    function validate(current: string[]): string | null {
        if (required && current.length === 0)
            return requiredText                                          // "Required."
        if (current.length < minSelections)
            return tooFewText ?? `Please select at least ${minSelections}.`
        if (current.length > maxSelections)
            return tooManyText ?? `Please select at most ${maxSelections}.`
        return null
    }

    useRegisterField<string[]>({
        name: fieldId,
        required,
        initialValue: initialValue as string[] ?? [],
        validate,   // pass validate into the register hook same as TextField does
    })

    const { value, error, setValue, setError, validate: validateField } = useField<string[]>(fieldId)


    const selected: string[] = value ?? []



    function toggle(optValue: string) {
        const next = isSingle
            ? selected.includes(optValue) && isOptionalSingle
                ? []
                : [optValue]
            : selected.includes(optValue)
                ? selected.filter(v => v !== optValue)
                : [...selected, optValue]

        if (next.length > maxSelections) {
            setError(tooManyText ?? `Please select at most ${maxSelections}.`)
            return
        }
        setValue(next)
        validateField()
    }

    // validate on blur of the whole group — fire when focus leaves the container
    function handleBlur(e: React.FocusEvent<HTMLDivElement>) {
        const stillInside = e.currentTarget.contains(e.relatedTarget as Node)
        if (!stillInside) validateField()
    }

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
            <div
                className="space-y-2"
                onBlur={handleBlur}
                tabIndex={-1}
                data-error={!!error || undefined}
                aria-invalid={!!error || undefined}
            >
                {options.map(opt => {
                    const checked = selected.includes(opt.value)
                    const isDisabled = disabled || opt.disabled
                    return (
                        <label
                            key={opt.value}
                            className={`flex items-center gap-3 ${optionClassName} ${checked ? optionActiveClassName : ""} ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
                        >
                            <input
                                type={isOptionalSingle ? "checkbox" : isSingle ? "radio" : "checkbox"}
                                name={fieldId}
                                checked={checked}
                                disabled={isDisabled}
                                onChange={() => toggle(opt.value)}
                                className={inputClassName}
                            />
                            <div className="flex-1 min-w-0">
                                <span className={checked ? optionActiveLabelClassName : optionLabelClassName}>
                                    {opt.label}
                                </span>
                                {opt.description && (
                                    <p className="text-xs text-stone-400 mt-0.5 leading-snug">{opt.description}</p>
                                )}
                            </div>
                            {opt.sublabel && (
                                <span className={optionSublabelClassName}>{opt.sublabel}</span>
                            )}
                        </label>
                    )
                })}
            </div>
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}