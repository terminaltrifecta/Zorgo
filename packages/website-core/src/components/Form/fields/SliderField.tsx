import { z } from "zod"
import { FieldSchema } from "../types"
import FieldLabel from "./FieldLabel"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"

const SliderFieldSchema = FieldSchema.extend({
    min: z.number().default(0),
    max: z.number().default(100),
    step: z.number().default(1),
    onChange: z.any().optional(),
})

type SliderFieldInput = Partial<z.infer<typeof SliderFieldSchema>> & { fieldId: string }

export default function SliderField(raw: SliderFieldInput) {
    const {
        fieldId, label, min, max, step, required, showLabel, showError,
        fieldClassName, containerClassName, fieldLabelClassName,
        fieldAsteriskClassName, fieldErrorClassName, initialValue, requiredText,
        disabled, onChange,
    } = SliderFieldSchema.parse(raw)

    function validate(v: number): string | null {
        if (required && v == null) return requiredText
        if (v < min) return `Must be at least ${min}.`
        if (v > max) return `Must be ${max} or fewer.`
        return null
    }

    useRegisterField<number>({ name: fieldId, required, validate, initialValue: (initialValue as number) ?? min })
    const { value, setValue, error, clearError, validate: validateField } = useField<number>(fieldId)

    return (
        <div className={containerClassName}>
            {showLabel && (
                <FieldLabel required={required} className={fieldLabelClassName} asteriskClassName={fieldAsteriskClassName}>
                    {label}
                </FieldLabel>
            )}
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value ?? min}
                disabled={disabled}
                onChange={e => {
                    const n = Number(e.target.value)
                    setValue(n)
                    clearError()
                    onChange?.(n)
                }}
                onBlur={validateField}
                data-error={!!error || undefined}
                className={fieldClassName}
            />
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}
