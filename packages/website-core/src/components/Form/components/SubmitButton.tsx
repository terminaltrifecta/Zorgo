// Form/components/SubmitButton.tsx
import React, { useRef } from "react"
import { z } from "zod"
import useFormStatus from "../hooks/useFormStatus"
import useFormValidity from "../hooks/useFormValidity"
import useFormValues from "../hooks/useFormValues"
import { useFormStore } from "@zorgo/universal/store/FormStore"

const SubmitButtonSchema = z.object({
    label: z.string().default("Submit"),
    loadingLabel: z.string().default("Submitting..."),
    className: z.string().default(""),
})

type SubmitButtonProps = Partial<z.infer<typeof SubmitButtonSchema>> & {
    labelFn?: (values: Record<string, unknown>) => string
}

export default function SubmitButton(props: SubmitButtonProps) {
    const { labelFn, ...raw } = props
    const { label, loadingLabel, className } = SubmitButtonSchema.parse(raw)
    const isValid = useFormValidity()
    const { isSubmitting, isSubmitted } = useFormStatus()
    const values = useFormValues()
    const store = useFormStore()
    const buttonRef = useRef<HTMLButtonElement>(null)
    const isDisabled = !isValid || isSubmitting || isSubmitted

    const displayLabel = labelFn ? labelFn(values) : label

    function handleOverlayClick() {
        store.getState().validateAll()
        setTimeout(() => {
            const form = buttonRef.current?.form
            form?.querySelector('[data-field-error]')
                ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }, 50)
    }

    return (
        <div style={{ position: 'relative' }}>
            <button
                ref={buttonRef}
                type="submit"
                disabled={isDisabled}
                className={className}
            >
                {isSubmitting ? loadingLabel : displayLabel}
            </button>
            {isDisabled && (
                <div
                    onClick={handleOverlayClick}
                    style={{ position: 'absolute', inset: 0, cursor: 'pointer' }}
                />
            )}
        </div>
    )
}
