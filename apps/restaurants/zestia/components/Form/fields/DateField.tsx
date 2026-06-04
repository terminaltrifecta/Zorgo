import { useRef } from "react"
import NativeDateInput from "../primitives/DateInput"
import useRegisterField from "../hooks/useRegisterField"
import useField from "../hooks/useField"
import { useFormStore } from "@zorgo/universal/store/FormStore"
import {
    defaultDateAndTime,
    getMinDateString,
    getMinTimeForDate,
    validateDateValue,
} from "../datetimeValidation"
import { getTodayDateString } from "../utils"

export default function DateField({
    className,
    minimumNoticeHours,
}: {
    className?: string
    minimumNoticeHours?: number | null
}) {
    const store = useFormStore()
    const noticeRef = useRef(minimumNoticeHours)
    noticeRef.current = minimumNoticeHours

    const { date: defaultDate } = defaultDateAndTime(minimumNoticeHours)
    const minDate = getMinDateString(minimumNoticeHours)

    useRegisterField<string>({
        name: "date",
        required: true,
        validate: v => validateDateValue(v, noticeRef.current),
        defaultValue: defaultDate,
    })

    const { value, setValue, error, clearError, validate } = useField<string>("date")

    function resolveDate(raw: string) {
        return raw || minDate || getTodayDateString()
    }

    function applyDate(raw: string) {
        const nextDate = resolveDate(raw)
        setValue(nextDate)

        const minTime = getMinTimeForDate(nextDate, noticeRef.current)
        const time = store.getState().values.time as string | undefined
        if (minTime && time && time < minTime) {
            store.getState().setValue("time", minTime)
        }

        clearError()
        store.getState().clearError("time")
        return nextDate
    }

    function handleBlur() {
        const nextDate = resolveDate(value ?? "")
        if (nextDate !== value) setValue(nextDate)
        validate()
        store.getState().validateField("time")
    }

    return (
        <NativeDateInput
            name="date"
            value={value ?? ""}
            min={minDate}
            onChange={applyDate}
            onBlur={handleBlur}
            hasError={!!error}
            className={className}
        />
    )
}
