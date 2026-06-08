// Form/fields/PhoneField.tsx
import { z } from "zod"
import TextField from "./TextField"
import { FieldProps, FieldSchema } from "../interfaces"


import { format, isValid, parse, isBefore, isAfter } from "date-fns"

const ISO_DATE = "yyyy-MM-dd"

function validateDate(
    v: string,
    min?: string,
    max?: string,
    unavailable?: string[],
): string | null {
    const d = parse(v, ISO_DATE, new Date())
    if (!isValid(d) || format(d, ISO_DATE) !== v) return "Please enter a valid date."
    if (min && isBefore(d, parse(min, ISO_DATE, new Date()))) return `Please choose ${min} or later.`
    if (max && isAfter(d, parse(max, ISO_DATE, new Date()))) return `Please choose ${max} or earlier.`
    if (unavailable?.includes(v)) return "This date is unavailable."
    return null
}

function sanitizeDate(raw: string): string {
    return raw.replace(/[^\d-]/g, "").slice(0, 10)
}


const DateFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("date"),
    label: z.string().default("Event date"),
    autoCompleteType: z.string().default("off"),
    inputType: z.literal("date").default("date"),
    minimumNoticeHours: z.number().nullable().optional(),

    minDate: z.date().optional().default(new Date()),
    maxDate: z.date().optional(),
    unavailableDates: z.array(z.date()).optional(),

})
export default function DateField(raw: Partial<z.infer<typeof DateFieldSchema>>) {
    const parsed = DateFieldSchema.parse(raw)
    const {
        minDate,
        maxDate,
        unavailableDates,
        minimumNoticeHours, // strip — not a TextField prop
        ...textFieldProps
    } = parsed

    const minIso = minDate ? format(minDate, ISO_DATE) : undefined
    const maxIso = maxDate ? format(maxDate, ISO_DATE) : undefined
    const unavailableIso = unavailableDates?.map(d => format(d, ISO_DATE))

    // Same threading as PhoneField — TextField calls these with the stored string
    function validate(v: string): string | null {
        return validateDate(v, minIso, maxIso, unavailableIso)
    }

    return (
        <TextField
            {...textFieldProps}
            validate={validate}
            sanitize={sanitizeDate}
        />
    )
}