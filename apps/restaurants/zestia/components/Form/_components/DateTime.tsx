import { useEffect } from "react";
import FieldLabel from "./FieldLabel";
import FieldError from "./FieldError";
import { useCallback } from "react";
import { getTodayDateString, getCurrentTimeString } from "../utils";
import { inputClass, nativePickerInputClass } from "../constants";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import { useStore } from "zustand";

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
    const store = useFormStore()
    const value = useStore(store, s => s.values.eventDate)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const fieldError = useStore(store, s => s.fieldErrors.eventDate)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)


    useEffect(() => {
        return registerField({
            name: "eventDate",
            required: true,
            validate: (value) => {
                if (!value) return "Required."
                if (isPastDate(value)) return "Please choose today or a future date."
                return null
            },
        })
    }, [registerField])

    return (
        <div className="flex flex-col md:flex-row gap-6">
            <div className="flex-1">
                <FieldLabel required>Event date</FieldLabel>
                <FieldError name="eventDate" />
                <input
                    type="date"
                    value={value}
                    min={getTodayDateString()}
                    onChange={(e) => {
                        const nextDate = e.target.value || getTodayDateString()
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
                        validateField("eventDate")
                        validateField("startTime")
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
                />
            </div>
            <div className="flex-1">
                <FieldLabel required>Start time</FieldLabel>
                <FieldError name="startTime" />
                <input
                    type="time"
                    value={value}
                    min={getCurrentTimeString()}
                    max="23:59"
                    onChange={(e) => {
                        const nextTime = e.target.value || getCurrentTimeString()
                        setValue("startTime", nextTime)
                        clearError("startTime")
                    }}
                    onInput={(e) => {
                        const nextTime = e.currentTarget.value || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setValue("startTime", nextTime)
                            e.currentTarget.value = nextTime
                            return
                        }
                        clearError("startTime")
                    }}
                    onBlur={(e) => {
                        const nextTime = e.currentTarget.value || getCurrentTimeString()
                        if (!e.currentTarget.value) {
                            setValue("startTime", nextTime)
                            e.currentTarget.value = nextTime
                        }
                        validateField("startTime")
                    }}
                    className={`${inputClass} ${nativePickerInputClass} ${fieldError ? "border-zestia-red-500" : ""}`}
                />
            </div>
        </div>

    )
}
