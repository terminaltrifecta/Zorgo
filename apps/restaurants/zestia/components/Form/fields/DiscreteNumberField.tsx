// Form/fields/DiscreteNumberField.tsx
import { z } from "zod"
import TextField from "./TextField"
import { FieldSchema } from "../interfaces"



function sanitizeDiscreteNumber(raw: string): string {
    return raw.replace(/[^0-9]/g, "").slice(0, 255)
}

const DiscreteNumberFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("discreteNumber"),
    placeholder: z.string().default("10"),
    label: z.string().default("Number of guests"),
    min: z.number().default(10),
    max: z.number().default(5000),
    minErrorText: z.string().default("Must be at least 10."),
    maxErrorText: z.string().default("Must be 5000 or fewer."),
    step: z.number().default(1),
})
function buildValidateDiscreteNumber(
    min: number,
    max: number,
    minErrorText?: string,
    maxErrorText?: string,
): (v: string) => string | null {
    return (v: string) => {
        const n = Number(v)

        if (Number.isNaN(n)) {
            return "Please enter a valid number."
        }
        if (n < min) {
            return minErrorText ?? `Must be at least ${min}.`
        }
        if (n > max) {
            return maxErrorText ?? `Must be ${max} or fewer.`
        }
        return null
    }
}

export default function DiscreteNumberField(raw: Partial<z.infer<typeof DiscreteNumberFieldSchema>>) {
    const parsed = DiscreteNumberFieldSchema.parse(raw)
    const {
        min,
        max,
        minErrorText,
        maxErrorText,
        ...rest } = parsed

    return (
        <TextField
            {...rest}
            validate={buildValidateDiscreteNumber(min, max, minErrorText, maxErrorText)}
            sanitize={sanitizeDiscreteNumber}
        />
    )
}