// Form/components/SubmitButton.tsx
import React from "react"
import { z } from "zod"
import useFormStatus from "../hooks/useFormStatus"
import useFormValidity from "../hooks/useFormValidity"
import useFormValues from "../hooks/useFormValues"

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
    const isDisabled = !isValid || isSubmitting || isSubmitted

    const displayLabel = labelFn ? labelFn(values) : label

    return (
        <button
            type="submit"
            disabled={isDisabled}
            className={className}
        >
            {isSubmitting ? loadingLabel : displayLabel}
        </button>
    )
}
