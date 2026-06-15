import { z } from "zod"
import TextField from "./TextField"
import { FieldSchema } from "../interfaces"

function validateEmail(v: string): string | null {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
        ? null
        : "Please enter a valid email address."
}

const EmailFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("email"),
    placeholder: z.string().default("Email"),
    label: z.string().default("Email"),
    autoCompleteType: z.string().default("email"),
})

export default function EmailField(raw: Partial<z.infer<typeof EmailFieldSchema>>) {
    const parsed = EmailFieldSchema.parse(raw)

    return (
        <TextField
            {...parsed}
            validate={validateEmail}
        />
    )
}
