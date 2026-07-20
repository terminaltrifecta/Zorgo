// Form/composites/DateTime.tsx
import React from "react"
import { z } from "zod"
import { FieldSchema } from "../types"
import DateField from "../fields/DateField"
import TimeField, { TimeSpan } from "../fields/TimeField"
import FieldError from "../components/FieldError"
import useFormValues from "../hooks/useFormValues"
import { normalizeConditionValues } from "../utils"

type ReactiveTimeProp = string | ((values: Record<string, unknown>) => string | undefined)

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
    closedSpans: z.array(z.object({ from: z.string(), to: z.string() })).optional(),
    timezone: z.string().default(
        Intl.DateTimeFormat().resolvedOptions().timeZone
    ),

    // per-field seed overrides
    dateInitialValue: z.string().optional(),
    timeInitialValue: z.string().optional(),
})

type DateTimeInput = Omit<Partial<z.infer<typeof DateTimeSchema>>, "minTime" | "maxTime"> & {
    minTime?: ReactiveTimeProp
    maxTime?: ReactiveTimeProp
    timeBounds?: (values: Record<string, unknown>) => { min?: string; max?: string }
}

export default function DateTime(rawInput: DateTimeInput) {
    const { minTime: minTimeProp, maxTime: maxTimeProp, timeBounds, ...raw } = rawInput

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
        closedSpans,
        timezone,

        // per-field seed overrides
        dateInitialValue,
        timeInitialValue,

        ...shared
    } = DateTimeSchema.parse(raw)

    const formValues = normalizeConditionValues(useFormValues())
    const bounds = timeBounds ? timeBounds(formValues) : undefined
    const minTime = bounds?.min ?? (typeof minTimeProp === "function" ? minTimeProp(formValues) : minTimeProp)
    const maxTime = bounds?.max ?? (typeof maxTimeProp === "function" ? maxTimeProp(formValues) : maxTimeProp)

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
                    initialValue={dateInitialValue ?? shared.initialValue}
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
                    initialValue={timeInitialValue ?? shared.initialValue}
                />
            </div>
            <FieldError name={dateFieldId} className={shared.fieldErrorClassName} />
            <FieldError name={timeFieldId} className={shared.fieldErrorClassName} />
        </div>
    )
}
