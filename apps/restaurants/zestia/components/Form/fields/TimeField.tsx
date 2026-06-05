import { useRef } from "react"
import { format, FormatOptions } from "date-fns"
import NativeTimeInput from "../primitives/TimeInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"
import { useFormStore } from "@zorgo/universal/store/FormStore"
import { useStore } from "zustand"
import {
    defaultDateAndTime,
    getMinTimeForDate,
    validateTimeValue,
} from "../datetimeValidation"
import type { TimeConstraints } from "../timeConstraints"
import { getCurrentTimeString } from "../utils"
import { FieldProps } from "../interfaces"

export interface TimeFieldProps extends FieldProps<string> {
    displayFormat?: Parameters<typeof format>[1]
    displayOptions?: FormatOptions
    constraints?: TimeConstraints
    outOfRangeMessage?: string
    minimumNoticeHours?: number | null
}
export type { TimeConstraints } from "../timeConstraints"
export { isTimeWithinInclusiveRange } from "../timeConstraints"

function renderTime(
    isoTime: string,
    formatString: string,
    options?: FormatOptions
) {
    const trimmed = isoTime.trim()
    const parsed = new Date(trimmed.includes("T") ? trimmed : `1970-01-01T${trimmed}`)
    return format(parsed, formatString, options)
}

export default function TimeField({
    className,
    displayFormat = "h:mm a",
    displayOptions,
    constraints,
    outOfRangeMessage,
    minimumNoticeHours,
}: {
    className?: string
    displayFormat?: Parameters<typeof format>[1]
    displayOptions?: FormatOptions
    constraints?: TimeConstraints
    outOfRangeMessage?: string
    minimumNoticeHours?: number | null
}) {
    const store = useFormStore()
    const constraintsRef = useRef(constraints)
    constraintsRef.current = constraints
    const noticeRef = useRef(minimumNoticeHours)
    noticeRef.current = minimumNoticeHours
    const outOfRangeRef = useRef(outOfRangeMessage)
    outOfRangeRef.current = outOfRangeMessage
    const formatRef = useRef({ displayFormat, displayOptions })
    formatRef.current = { displayFormat, displayOptions }

    const { time: defaultTime } = defaultDateAndTime(minimumNoticeHours)

    useRegisterField<string>({
        name: "time",
        required: true,
        validate: v => {
            const date = store.getState().values.date as string | undefined
            return validateTimeValue(v, date, {
                minimumNoticeHours: noticeRef.current,
                constraints: constraintsRef.current,
                outOfRangeMessage: outOfRangeRef.current,
                formatTime: tz =>
                    renderTime(
                        tz,
                        formatRef.current.displayFormat,
                        formatRef.current.displayOptions
                    ),
            })
        },
        defaultValue: defaultTime,
    })

    const date = useStore(store, s => s.values.date as string | undefined)
    const { value, setValue, error, clearError, validate } = useField<string>("time")

    const noticeMin = getMinTimeForDate(date ?? "", minimumNoticeHours)
    const constraintMin = constraints?.startTz
    const minTime = [noticeMin, constraintMin]
        .filter((t): t is string => !!t)
        .sort()
        .at(-1)

    function resolveTime(raw: string) {
        return raw || minTime || getCurrentTimeString()
    }

    function applyTime(raw: string) {
        setValue(resolveTime(raw))
        clearError()
        store.getState().clearError("date")
    }

    function handleBlur() {
        const nextTime = resolveTime(value ?? "")
        if (nextTime !== value) setValue(nextTime)
        validate()
        store.getState().validateField("date")
    }

    return (
        <NativeTimeInput
            name="time"
            value={value ?? ""}
            min={minTime}
            max={constraints?.endTz ?? "23:59"}
            onChange={applyTime}
            onBlur={handleBlur}
            hasError={!!error}
            className={className}
        />
    )
}
