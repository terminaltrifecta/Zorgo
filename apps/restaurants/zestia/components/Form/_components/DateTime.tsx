import { useEffect } from "react";
import { useDynamicForm } from "../Form";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { useCallback } from "react";
import { getTodayDateString, getCurrentTimeString } from "../utils";
import { inputClass, nativePickerInputClass } from "../constants";

function combineLocalDateTime(date: string, time: string) {
    return new Date(`${date}T${time}`)
}

function isPastDate(date: string, now = new Date()) {
    return date < getTodayDateString(now)
}

function isPastDateTime(date: string, time: string, now = new Date()) {
    return combineLocalDateTime(date, time) < now
}

function getEarliestAllowedDateTime(hours: number, now = new Date()) {
    return new Date(now.getTime() + hours * 3600000)
}

export default function DateTimeField({ minimumAcceptableValue }: { minimumAcceptableValue?: number } = {}) {
    const { values, setValue, clearError, fieldErrors, registerField, validateField } = useDynamicForm()
    const noticeHours = minimumAcceptableValue ?? 0
    const hasNotice = noticeHours > 0
    const now = new Date()
    const earliestAllowed = hasNotice ? getEarliestAllowedDateTime(noticeHours, now) : now
    const minDate = getTodayDateString(earliestAllowed)
    const minStartTime =
        values.eventDate === minDate ? getCurrentTimeString(earliestAllowed) : undefined

    const tooSoonDateMessage = hasNotice
        ? `Please choose a date at least ${noticeHours} hours from now.`
        : null
    const tooSoonTimeMessage = hasNotice
        ? `Please choose a time at least ${noticeHours} hours from now.`
        : null

    const validateEventDateInput = useCallback((nextDate: string) => {
        const validatedAt = new Date()

        if (!nextDate) return "Required."
        if (hasNotice) {
            const earliest = getEarliestAllowedDateTime(noticeHours, validatedAt)
            if (nextDate < getTodayDateString(earliest)) return tooSoonDateMessage
            return null
        }
        if (isPastDate(nextDate, validatedAt)) return "Please choose today or a future date."

        return null
    }, [hasNotice, noticeHours, tooSoonDateMessage])

    const validateStartTimeInput = useCallback((nextTime: string, nextDate: string) => {
        const validatedAt = new Date()

        if (!nextTime) return "Required."
        if (!nextDate) return null
        if (hasNotice) {
            const earliest = getEarliestAllowedDateTime(noticeHours, validatedAt)
            if (nextDate < getTodayDateString(earliest)) return null
            if (combineLocalDateTime(nextDate, nextTime) < earliest) return tooSoonTimeMessage
            return null
        }
        if (isPastDate(nextDate, validatedAt)) return null
        if (isPastDateTime(nextDate, nextTime, validatedAt)) return "Please choose a time in the future."

        return null
    }, [hasNotice, noticeHours, tooSoonTimeMessage])

    useEffect(() => {
        if (!hasNotice) return
        const earliest = getEarliestAllowedDateTime(noticeHours)
        if (combineLocalDateTime(values.eventDate, values.startTime) < earliest) {
            setValue("eventDate", getTodayDateString(earliest))
            setValue("startTime", getCurrentTimeString(earliest))
        }
    }, [hasNotice, noticeHours, setValue])

    useEffect(() => {
        const unregisterEventDate = registerField({
            name: "eventDate",
            required: true,
            validate: (value) => validateEventDateInput(String(value)),
        })
        const unregisterStartTime = registerField({
            name: "startTime",
            required: true,
            validate: (value, allValues) => validateStartTimeInput(String(value), allValues.eventDate),
        })

        return () => {
            unregisterEventDate()
            unregisterStartTime()
        }
    }, [registerField, validateEventDateInput, validateStartTimeInput])

    return (
        <div className="flex flex-col md:flex-row gap-6">
            <div className="flex-1">
                <FieldLabel required>Event date</FieldLabel>
                <FieldError name="eventDate" />
                <input
                    type="date"
                    value={values.eventDate}
                    min={minDate}
                    onChange={(e) => {
                        const nextDate = e.target.value || getTodayDateString()
                        const nextMinTime =
                            nextDate === minDate ? getCurrentTimeString(earliestAllowed) : undefined
                        if (nextMinTime && values.startTime && values.startTime < nextMinTime) {
                            setValue("startTime", nextMinTime)
                        }
                        setValue("eventDate", nextDate)
                        clearError("eventDate")
                        clearError("startTime")
                    }}
                    onInput={(e) => {
                        const nextDate = e.currentTarget.value || getTodayDateString()
                        if (!e.currentTarget.value) {
                            setValue("eventDate", nextDate)
                            e.currentTarget.value = getTodayDateString()
                            return
                        }
                        clearError("eventDate")
                    }}
                    onBlur={(e) => {
                        const nextDate = e.currentTarget.value || getTodayDateString()
                        if (!e.currentTarget.value) {
                            setValue("eventDate", nextDate)
                            e.currentTarget.value = getTodayDateString()
                        }
                        validateField("eventDate", { eventDate: nextDate })
                        validateField("startTime", { eventDate: nextDate })
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.eventDate ? "border-zestia-red-500" : ""}`}
                />
            </div>
            <div className="flex-1">
                <FieldLabel required>Start time</FieldLabel>
                <FieldError name="startTime" />
                <input
                    type="time"
                    value={values.startTime}
                    min={minStartTime}
                    max="23:59"
                    onChange={(e) => {
                        const nextTime = e.target.value || minStartTime || getCurrentTimeString()
                        setValue("startTime", nextTime)
                        clearError("startTime")
                    }}
                    onInput={(e) => {
                        const nextTime = e.currentTarget.value || minStartTime || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setValue("startTime", nextTime)
                            e.currentTarget.value = nextTime
                            return
                        }
                        clearError("startTime")
                    }}
                    onBlur={(e) => {
                        const nextTime = e.currentTarget.value || minStartTime || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setValue("startTime", nextTime)
                            e.currentTarget.value = nextTime
                        }
                        validateField("startTime", { startTime: nextTime })
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldErrors.startTime ? "border-zestia-red-500" : ""}`}
                />
            </div>
        </div>

    )
}
