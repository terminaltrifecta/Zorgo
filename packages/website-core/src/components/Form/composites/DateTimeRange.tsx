// Form/composites/DateTimeRange.tsx
import React from "react"
import { z } from "zod"
import { FieldSchema } from "../types"
import DateField from "../fields/DateField"
import TimeField from "../fields/TimeField"
import FieldError from "../components/FieldError"
import useFormValues from "../hooks/useFormValues"

const DateTimeRangeSchema = FieldSchema.extend({
    fieldId: z.string().default("dateTimeRange"),

    dateLabel: z.string().default("Event date"),
    dateFieldId: z.string().default("date"),
    minDate: z.date().optional(),
    maxDate: z.date().optional(),
    unavailableDates: z.array(z.date()).optional(),
    minimumNoticeHours: z.number().nullable().optional(),

    startTimeLabel: z.string().default("Start time"),
    startTimeFieldId: z.string().default("startTime"),
    endTimeLabel: z.string().default("End time"),
    endTimeFieldId: z.string().default("endTime"),
    closedSpans: z.array(z.object({ from: z.string(), to: z.string() })).optional(),
    timezone: z.string().default(Intl.DateTimeFormat().resolvedOptions().timeZone),

    dateInitialValue: z.string().optional(),
    startTimeInitialValue: z.string().optional(),
    endTimeInitialValue: z.string().optional(),
})

export default function DateTimeRange(raw: Partial<z.infer<typeof DateTimeRangeSchema>>) {
    const {
        fieldId: _fieldId,
        inputType: _inputType,

        dateLabel,
        dateFieldId,
        minDate,
        maxDate,
        unavailableDates,
        minimumNoticeHours,

        startTimeLabel,
        startTimeFieldId,
        endTimeLabel,
        endTimeFieldId,
        closedSpans,
        timezone,

        dateInitialValue,
        startTimeInitialValue,
        endTimeInitialValue,

        ...shared
    } = DateTimeRangeSchema.parse(raw)

    const values = useFormValues()
    const startTimeValue = values[startTimeFieldId] as string | undefined

    // ponytail: md:contents makes the time wrapper disappear on desktop so all 3 fields are peers in the flex-row
    return (
        <div className="flex flex-col w-full gap-1">
            <div className="flex flex-col md:flex-row w-full gap-4">
                <DateField
                    {...shared}
                    inputType="date"
                    fieldId={dateFieldId}
                    label={dateLabel}
                    minDate={minDate}
                    maxDate={maxDate}
                    unavailableDates={unavailableDates}
                    minimumNoticeHours={minimumNoticeHours}
                    containerClassName="flex flex-col w-full md:flex-1 md:min-w-0"
                    showError={false}
                    initialValue={dateInitialValue ?? shared.initialValue}
                />
                <div className="flex flex-row gap-4 md:contents">
                    <TimeField
                        {...shared}
                        inputType="time"
                        fieldId={startTimeFieldId}
                        label={startTimeLabel}
                        closedSpans={closedSpans}
                        minimumNoticeHours={minimumNoticeHours}
                        dateFieldId={dateFieldId}
                        timezone={timezone}
                        containerClassName="flex flex-col flex-1 min-w-0 md:flex-1"
                        showError={false}
                        initialValue={startTimeInitialValue ?? shared.initialValue}
                    />
                    <TimeField
                        {...shared}
                        inputType="time"
                        fieldId={endTimeFieldId}
                        label={endTimeLabel}
                        minTime={startTimeValue}
                        closedSpans={closedSpans}
                        dateFieldId={dateFieldId}
                        timezone={timezone}
                        containerClassName="flex flex-col flex-1 min-w-0 md:flex-1"
                        showError={false}
                        initialValue={endTimeInitialValue ?? shared.initialValue}
                    />
                </div>
            </div>
            <FieldError name={dateFieldId} className={shared.fieldErrorClassName} />
            <FieldError name={startTimeFieldId} className={shared.fieldErrorClassName} />
            <FieldError name={endTimeFieldId} className={shared.fieldErrorClassName} />
        </div>
    )
}
