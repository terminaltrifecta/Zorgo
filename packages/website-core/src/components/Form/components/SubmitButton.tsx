// Form/components/SubmitButton.tsx
import React from "react"
import { z } from "zod"
import useFormStatus from "../hooks/useFormStatus"
import useFormValidity from "../hooks/useFormValidity"

const SubmitButtonSchema = z.object({
    label: z.string().default("Submit"),
    loadingLabel: z.string().default("Submitting..."),
    className: z.string().default(""),
})

type SubmitButtonInput = Partial<z.infer<typeof SubmitButtonSchema>>

export default function SubmitButton(raw: SubmitButtonInput) {
    const { label, loadingLabel, className } = SubmitButtonSchema.parse(raw)
    const isValid = useFormValidity()
    const { isSubmitting, isSubmitted } = useFormStatus()
    const isDisabled = !isValid || isSubmitting || isSubmitted

    return (
        <button
            type="submit"
            disabled={isDisabled}
            className={className}
        >
            {isSubmitting ? loadingLabel : label}
        </button>
    )
}
