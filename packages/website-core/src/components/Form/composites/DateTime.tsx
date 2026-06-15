// Form/composites/DateTime.tsx
import React from "react"
import { z } from "zod"
import { FieldSchema } from "../types"
import DateField from "../fields/DateField"
import TimeField, { TimeSpan } from "../fields/TimeField"
import useField from "../hooks/useField"

const DateTimeSchema = FieldSchema.extend({
    // override fieldId default since composite doesn't use it directly
    fieldId: z.string().default("dateTime"),

    // layout
    outerClassName: z.string().default("flex flex-col md:flex-row w-full gap-4"),
    childClassName: z.string().default("flex flex-col w-full md:flex-1 md:min-w-0"),
    // date-specific
    dateLabel: z.string().default("Event date"),
    dateFieldId: z.string().default("date"),
    minDate: z.date().optional(),
    maxDate: z.date().optional(),
    unavailableDates: z.array(z.date()).optional(),
    minimumNoticeHours: z.number().nullable().optional(),

    // time-specific
    timeLabel: z.string().default("Start time"),
    timeFieldId: z.string().default("time"),
    minTime: z.string().optional(),
    maxTime: z.string().optional(),
    closedSpans: z.array(z.object({ from: z.string(), to: z.string() })).optional(),
    timezone: z.string().default(
        Intl.DateTimeFormat().resolvedOptions().timeZone
    ),
})

type DateTimeInput = Partial<z.infer<typeof DateTimeSchema>>

export default function DateTime(raw: DateTimeInput) {
    const {
        fieldId: _fieldId,
        outerClassName,
        childClassName,
        inputType: _inputType,  // strip — each child sets its own

        // date-specific
        dateLabel,
        dateFieldId,
        minDate,
        maxDate,
        unavailableDates,
        minimumNoticeHours,

        // time-specific
        timeLabel,
        timeFieldId,
        minTime,
        maxTime,
        closedSpans,
        timezone,

        ...shared
    } = DateTimeSchema.parse(raw)

    const { error: dateError } = useField(dateFieldId)
    const { error: timeError } = useField(timeFieldId)
    const compositeError = dateError ?? timeError

    return (
        <div className="flex flex-col w-full gap-1">
            <div className={outerClassName}>
                <DateField
                    {...shared}
                    inputType="date"
                    fieldId={dateFieldId}
                    label={dateLabel}
                    minDate={minDate}
                    maxDate={maxDate}
                    unavailableDates={unavailableDates}
                    minimumNoticeHours={minimumNoticeHours}
                    containerClassName={childClassName}
                    showError={false}
                />
                <TimeField
                    {...shared}
                    inputType="time"
                    fieldId={timeFieldId}
                    label={timeLabel}
                    minTime={minTime}
                    maxTime={maxTime}
                    closedSpans={closedSpans}
                    minimumNoticeHours={minimumNoticeHours}
                    dateFieldId={dateFieldId}
                    timezone={timezone}
                    containerClassName={childClassName}
                    showError={false}
                />
            </div>
            {compositeError && (
                <span className={shared.fieldErrorClassName}>{compositeError}</span>
            )}
        </div>
    )
}