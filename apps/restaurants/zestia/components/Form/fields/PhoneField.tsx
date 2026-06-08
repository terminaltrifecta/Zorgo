// Form/fields/PhoneField.tsx
import { z } from "zod"
import TextField from "./TextField"
import { FieldProps, FieldSchema } from "../interfaces"


function validatePhone(v: string): string | null {
    const digits = v.replace(/\D/g, "")
    const isTen = /^\d{10}$/.test(digits)
    const isElevenWithUSCode = /^1\d{10}$/.test(digits)
    return isTen || isElevenWithUSCode
        ? null
        : "Please enter a valid 10-digit phone number."
}

function sanitizePhone(raw: string): string {
    let digits = raw.replace(/\D/g, "")

    // Optional leading US country code
    if (digits.startsWith("1") && digits.length > 10) {
        digits = digits.slice(0, 11)
        const local = digits.slice(1) // 10-digit national number
        return `+1 (${local.slice(0, 3)}) ${local.slice(3, 6)}-${local.slice(6, 10)}`
    }

    digits = digits.slice(0, 10)
    if (digits.length <= 3) return digits
    if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}

const PhoneFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("phone"),
    placeholder: z.string().default("(586) 313-2480"),
    label: z.string().default("Phone number"),
})

export default function PhoneField(raw: Partial<z.infer<typeof PhoneFieldSchema>>) {

    const parsed = PhoneFieldSchema.parse({
        ...raw,
    })

    const {
        placeholder,
        ...shared
    } = parsed


    return (
        <TextField
            {...shared}
            fieldId="phone"
            placeholder={placeholder}
            validate={validatePhone}
            sanitize={sanitizePhone}
        />
    )
}