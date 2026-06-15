// Form/fields/DateField.tsx
import { z } from "zod"
import TextField from "./TextField"
import { FieldSchema } from "../types"
import { format, isValid, parse, isBefore, isAfter, addHours, startOfDay } from "date-fns"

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
    if (unavailable?.includes(v)) return "This date is unavailable. Please choose another."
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
    minDate: z.date().optional(),            // explicit override
    maxDate: z.date().optional(),
    unavailableDates: z.array(z.date()).optional(),
})

export default function DateField(raw: Partial<z.infer<typeof DateFieldSchema>>) {
    const {
        minDate: minDateOverride,
        maxDate,
        unavailableDates,
        minimumNoticeHours,
        ...textFieldProps
    } = DateFieldSchema.parse(raw)

    // minimumNoticeHours drives minDate if no explicit override is passed
    // addHours from now, then floor to start of that day so the date
    // picker blocks the whole day, not just times before the cutoff
    const minDate = minDateOverride
        ?? (minimumNoticeHours
            ? startOfDay(addHours(new Date(), minimumNoticeHours))
            : startOfDay(new Date()))

    const minIso = format(minDate, ISO_DATE)
    const maxIso = maxDate ? format(maxDate, ISO_DATE) : undefined
    const unavailableIso = unavailableDates?.map(d => format(d, ISO_DATE))

    function validate(v: string): string | null {
        return validateDate(v, minIso, maxIso, unavailableIso)
    }

    const derivedInitialValue = (textFieldProps.initialValue as string) ?? (
        minimumNoticeHours
            ? format(startOfDay(addHours(new Date(), minimumNoticeHours)), ISO_DATE)
            : minIso
    )

    return (
        <TextField
            {...textFieldProps}
            initialValue={derivedInitialValue}
            min={minIso}
            max={maxIso}
            validate={validate}
            sanitize={sanitizeDate}
        />
    )
}