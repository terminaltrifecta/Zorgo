// Form/fields/CheckboxField.tsx
"use client"
import React from "react"
import { z } from "zod"
import { FieldSchema } from "../types"
import FieldError from "../components/FieldError"
import useField from "../hooks/useField"
import useRegisterField from "../hooks/useRegisterField"

const CheckboxFieldSchema = FieldSchema.extend({
    checkboxClassName: z.string().default("mt-0.5 h-5 w-5 shrink-0 rounded"),
    labelClassName: z.string().default("pt-0.5 text-sm leading-snug"),
})

type CheckboxFieldInput = Partial<z.infer<typeof CheckboxFieldSchema>> & {
    fieldId: string
    children: React.ReactNode
}

export default function CheckboxField({ children, ...raw }: CheckboxFieldInput) {
    const {
        fieldId,
        required,
        requiredText,
        showError,
        disabled,
        containerClassName,
        fieldErrorClassName,
        checkboxClassName,
        labelClassName,
        initialValue,
    } = CheckboxFieldSchema.parse(raw)

    useRegisterField<boolean>({
        name: fieldId,
        required: false,
        validate: required ? (v: boolean) => (v ? null : requiredText) : undefined,
        initialValue: (initialValue as boolean) ?? false,
    })
    const { value, setValue, validate: validateField } = useField<boolean>(fieldId)

    return (
        <div className={containerClassName}>
            <div className="flex items-start gap-3 px-1 py-2 min-h-[44px]">
                <input
                    type="checkbox"
                    id={fieldId}
                    checked={value ?? false}
                    onChange={(e) => {
                        setValue(e.target.checked)
                        if (required) validateField()
                    }}
                    disabled={disabled}
                    className={checkboxClassName}
                />
                <label htmlFor={fieldId} className={labelClassName}>
                    {children}
                </label>
            </div>
            {showError && <FieldError name={fieldId} className={fieldErrorClassName} />}
        </div>
    )
}
