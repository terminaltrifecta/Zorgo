import { z } from "zod"
import { FieldSchema } from "../types"
import FieldLabel from "../fields/FieldLabel"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"
import React, { useRef, useEffect } from "react"

const GuestCountFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("guestCount"),
    label: z.string().default("Number of guests"),
    placeholder: z.string().default("10"),
    min: z.number().default(10),
    max: z.number().default(5000),
    step: z.number().default(1),
    minErrorText: z.string().optional(),
    maxErrorText: z.string().optional(),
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
        if (n < min) return minErrorText ?? `Must be at least ${min}.`
        if (n > max) return maxErrorText ?? `Must be ${max} or fewer.`
        return null
    }

    useRegisterField<string>({ name: fieldId, required, validate, initialValue: (initialValue as string) ?? String(min) })
    const { value, setValue, error, clearError, validate: validateField } = useField<string>(fieldId)

    // Stable refs so the touch useEffect closure doesn't go stale
    const setValueRef = useRef(setValue)
    const clearErrorRef = useRef(clearError)
    const validateFieldRef = useRef(validateField)
    useEffect(() => { setValueRef.current = setValue }, [setValue])
    useEffect(() => { clearErrorRef.current = clearError }, [clearError])
    useEffect(() => { validateFieldRef.current = validateField }, [validateField])

    const numericValue = Number(value) || min
    const fillPct = Math.max(0, Math.min(100, ((numericValue - min) / (max - min)) * 100))

    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        const input = inputRef.current
        if (!input) return

        let startX = 0
        let startY = 0

        function valueAt(clientX: number): string {
            const { left, width } = input!.getBoundingClientRect()
            const ratio = Math.max(0, Math.min(1, (clientX - left) / width))
            const raw = min + (max - min) * ratio
            return String(Math.max(min, Math.min(max, Math.round(raw / step) * step)))
        }

        function onTouchStart(e: TouchEvent) {
            startX = e.changedTouches[0]!.clientX
            startY = e.changedTouches[0]!.clientY
            setValueRef.current(valueAt(startX))
            clearErrorRef.current()
        }

        function onTouchMove(e: TouchEvent) {
            const dx = Math.abs(e.changedTouches[0]!.clientX - startX)
            const dy = Math.abs(e.changedTouches[0]!.clientY - startY)
            if (dx > dy) e.preventDefault()
            setValueRef.current(valueAt(e.changedTouches[0]!.clientX))
            clearErrorRef.current()
        }

        function onTouchEnd() {
            validateFieldRef.current()
        }

        input.addEventListener('touchstart', onTouchStart, { passive: true })
        input.addEventListener('touchmove', onTouchMove, { passive: false })
        input.addEventListener('touchend', onTouchEnd, { passive: true })

        return () => {
            input.removeEventListener('touchstart', onTouchStart)
            input.removeEventListener('touchmove', onTouchMove)
            input.removeEventListener('touchend', onTouchEnd)
        }
    }, []) // min/max/step/fieldId are fixed per instance; callbacks accessed via refs

    return (
        <div className={containerClassName}>
            {showLabel && (
                <FieldLabel required={required} className={fieldLabelClassName} asteriskClassName={fieldAsteriskClassName}>
                    {label}
                </FieldLabel>
            )}
            <div className="flex items-center gap-4">
                <div className={`flex flex-[6] flex-col ${sliderClassName}`}>
                    <input
                        ref={inputRef}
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
                    <div className="flex justify-between text-xs text-stone-400 mt-2 px-0.5">
                        <span>{min}</span>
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
                    className={`flex-1 text-center ${fieldClassName}`}
                />
            </div>
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}
