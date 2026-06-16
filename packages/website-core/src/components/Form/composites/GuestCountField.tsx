import { z } from "zod"
import { FieldSchema } from "../types"
import FieldLabel from "../fields/FieldLabel"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"
import React from "react"

const GuestCountFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("guestCount"),
    label: z.string().default("Number of guests"),
    placeholder: z.string().default("10"),
    min: z.number().default(10),
    max: z.number().default(5000),
    step: z.number().default(1),
    minErrorText: z.string().default("Must be at least 10."),
    maxErrorText: z.string().default("Must be 5000 or fewer."),
    sliderClassName: z.string().default("flex-[3]"),
})

type GuestCountFieldInput = Partial<z.infer<typeof GuestCountFieldSchema>>

export default function GuestCountField(raw: GuestCountFieldInput) {
    const {
        fieldId, label, placeholder, min, max, step, required, showLabel, showError,
        fieldClassName, containerClassName, fieldLabelClassName, fieldAsteriskClassName,
        fieldErrorClassName, initialValue, requiredText, minErrorText, maxErrorText,
        disabled, sliderClassName,
    } = GuestCountFieldSchema.parse(raw)

    function validate(v: string): string | null {
        if (!v?.trim()) return required ? requiredText : null
        const n = Number(v)
        if (Number.isNaN(n)) return "Please enter a valid number."
        if (n < min) return minErrorText
        if (n > max) return maxErrorText
        return null
    }

    useRegisterField<string>({ name: fieldId, required, validate, initialValue: initialValue as string })
    const { value, setValue, error, clearError, validate: validateField } = useField<string>(fieldId)

    const numericValue = Number(value) || min
    const fillPct = Math.round(((numericValue - min) / (max - min)) * 100)
    const midValue = Math.round((min + max) / 2)

    return (
        <div className={containerClassName}>
            {showLabel && (
                <FieldLabel required={required} className={fieldLabelClassName} asteriskClassName={fieldAsteriskClassName}>
                    {label}
                </FieldLabel>
            )}
            <div className="flex items-center gap-4">
                <div className={`flex flex-col ${sliderClassName}`}>
                    <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={numericValue}
                        disabled={disabled}
                        onChange={e => { setValue(e.target.value); clearError() }}
                        onBlur={validateField}
                        className={`w-full ${sliderClassName}`}
                        style={{ ['--slider-fill' as string]: `${fillPct}%` }}
                    />
                    <div className="flex justify-between text-xs text-stone-400 mt-1 px-0.5">
                        <span>{min}</span>
                        <span>{midValue}</span>
                        <span>{max}</span>
                    </div>
                </div>
                <input
                    type="text"
                    inputMode="numeric"
                    placeholder={placeholder}
                    value={value ?? ""}
                    disabled={disabled}
                    onChange={e => { setValue(e.target.value.replace(/[^0-9]/g, "").slice(0, 5)); clearError() }}
                    onBlur={validateField}
                    data-error={!!error || undefined}
                    className={`w-20 text-center ${fieldClassName}`}
                />
            </div>
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}
