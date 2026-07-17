// Form/fields/TimeField.tsx
import React, { useEffect, useRef } from "react"
import { z } from "zod"
import TextField from "./TextField"
import { FieldSchema } from "../types"
import { format, isValid, parse, isBefore, isAfter, startOfMinute, addHours, addMinutes } from "date-fns"
import { fromZonedTime, toZonedTime } from "date-fns-tz"
import useFormValues from "../hooks/useFormValues"
import useField from "../hooks/useField"

const ISO_DATE = "yyyy-MM-dd"
const ISO_TIME = "HH:mm"

export interface TimeSpan {
    from: string
    to: string
}

const TimeFieldSchema = FieldSchema.extend({
    fieldId: z.string().default("time"),
    label: z.string().default("Start time"),
    autoCompleteType: z.string().default("off"),
    inputType: z.literal("time").default("time"),
    minTime: z.string().optional(),
    maxTime: z.string().optional(),
    closedSpans: z.array(z.object({ from: z.string(), to: z.string() })).optional(),
    minimumNoticeHours: z.number().nullable().optional(),
    dateFieldId: z.string().default("date"),
    timezone: z.string().default(
        Intl.DateTimeFormat().resolvedOptions().timeZone
    ),
})

function parseTime(t: string): Date {
    return parse(t, ISO_TIME, new Date())
}

function formatTimeDisplay(t: string): string {
    return format(parseTime(t), "h:mm a")
}

function sanitizeTime(raw: string): string {
    return raw.replace(/[^\d:]/g, "").slice(0, 5)
}

export default function TimeField(raw: Partial<z.infer<typeof TimeFieldSchema>>) {
    const {
        minTime,
        maxTime,
        closedSpans,
        minimumNoticeHours,
        dateFieldId,
        timezone,
        ...textFieldProps
    } = TimeFieldSchema.parse(raw)

    // reactive — rebuilds validate whenever any form value changes
    const values = useFormValues()
    const dateValue = values[dateFieldId] as string | undefined

    // When the date changes, re-validate time if the user has already entered one.
    // The time's validate closure captures dateValue, so this picks up the new constraint.
    const { value: timeValue, validate: revalidateTime } = useField<string>(textFieldProps.fieldId)
    const isFirstRender = useRef(true)
    useEffect(() => {
        if (isFirstRender.current) { isFirstRender.current = false; return }
        if (timeValue) revalidateTime()
    }, [dateValue, minimumNoticeHours, minTime, maxTime]) // eslint-disable-line react-hooks/exhaustive-deps

    function validate(v: string): string | null {

        if (!/^\d{2}:\d{2}$/.test(v) || !isValid(parseTime(v)))
            return "Please enter a valid time."

        if (minTime && isBefore(parseTime(v), parseTime(minTime)))
            return `Please choose a time after ${formatTimeDisplay(minTime)}.`

        if (maxTime && isAfter(parseTime(v), parseTime(maxTime)))
            return `Please choose a time before ${formatTimeDisplay(maxTime)}.`

        if (closedSpans?.some(span =>
            !isBefore(parseTime(v), parseTime(span.from)) &&
            !isAfter(parseTime(v), parseTime(span.to))
        )) return "This time is unavailable."

        if (minimumNoticeHours && dateValue) {
            const combined = parse(
                `${dateValue} ${v}`,
                `${ISO_DATE} ${ISO_TIME}`,
                new Date()
            )
            if (!isValid(combined)) return "Please enter a valid date and time."

            const selectedUtc = fromZonedTime(combined, timezone)
            const earliestUtc = startOfMinute(addHours(new Date(), minimumNoticeHours))

            if (isBefore(selectedUtc, earliestUtc)) {
                const earliestLocal = toZonedTime(earliestUtc, timezone)
                const formatted = format(earliestLocal, "MMM d 'at' h:mm a")
                return `Please select a time at least ${minimumNoticeHours} hours from now (after ${formatted}).`
            }
        }

        return null
    }

    const derivedInitialValue = (textFieldProps.initialValue as string) ?? (
        minimumNoticeHours ? format(addMinutes(addHours(new Date(), minimumNoticeHours), 5), ISO_TIME) : undefined
    )

    return (
        <TextField
            {...textFieldProps}
            initialValue={derivedInitialValue}
            validate={validate}
            sanitize={sanitizeTime}
        />
    )
}