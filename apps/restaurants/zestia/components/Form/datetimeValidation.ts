import { defaultScheduledDatetimeLocal } from "@zorgo/universal/utils/cateringCartUtils"
import { getCurrentTimeString, getTodayDateString } from "./utils"
import type { TimeConstraints } from "./timeConstraints"
import { isTimeWithinInclusiveRange } from "./timeConstraints"

export function combineLocalDateTime(date: string, time: string) {
    return new Date(`${date}T${time}`)
}

export function isPastDate(date: string, now = new Date()) {
    return date < getTodayDateString(now)
}

export function isPastDateTime(date: string, time: string, now = new Date()) {
    return combineLocalDateTime(date, time) < now
}

export function getEarliestAllowedDateTime(
    minimumNoticeHours: number,
    now = new Date()
) {
    return new Date(now.getTime() + minimumNoticeHours * 3600000)
}

export function getMinDateString(
    minimumNoticeHours?: number | null,
    now = new Date()
) {
    const hours = minimumNoticeHours ?? 0
    if (hours <= 0) return getTodayDateString(now)
    return getTodayDateString(getEarliestAllowedDateTime(hours, now))
}

export function getMinTimeForDate(
    date: string,
    minimumNoticeHours?: number | null,
    now = new Date()
): string | undefined {
    const hours = minimumNoticeHours ?? 0
    const minDate = getMinDateString(minimumNoticeHours, now)
    if (date < minDate) return "23:59"
    if (date > minDate) return undefined

    if (hours > 0) {
        return getCurrentTimeString(getEarliestAllowedDateTime(hours, now))
    }
    if (date === getTodayDateString(now)) {
        return getCurrentTimeString(now)
    }
    return undefined
}

export function isBeforeMinimumNotice(
    date: string,
    time: string,
    minimumNoticeHours?: number | null,
    now = new Date()
) {
    const hours = minimumNoticeHours ?? 0
    if (hours <= 0) return isPastDateTime(date, time, now)
    const earliest = getEarliestAllowedDateTime(hours, now)
    return combineLocalDateTime(date, time) < earliest
}

export function defaultDateAndTime(minimumNoticeHours?: number | null) {
    if (minimumNoticeHours != null && minimumNoticeHours > 0) {
        const [date, time] = defaultScheduledDatetimeLocal(minimumNoticeHours).split("T")
        return { date, time }
    }
    return {
        date: getTodayDateString(),
        time: getCurrentTimeString(),
    }
}

export function validateDateValue(
    date: string,
    minimumNoticeHours?: number | null,
    now = new Date()
): string | null {
    if (!date.trim()) return "Date is required."

    const minDate = getMinDateString(minimumNoticeHours, now)
    if (date < minDate) {
        const hours = minimumNoticeHours ?? 0
        if (hours > 0) {
            return `Please choose a date at least ${hours} hours from now.`
        }
        return "Please choose today or a future date."
    }
    return null
}

export function validateTimeValue(
    time: string,
    date: string | undefined,
    options: {
        minimumNoticeHours?: number | null
        constraints?: TimeConstraints | null
        outOfRangeMessage?: string
        formatTime?: (tz: string) => string
        now?: Date
    } = {}
): string | null {
    const {
        minimumNoticeHours,
        constraints,
        outOfRangeMessage,
        formatTime,
        now = new Date(),
    } = options

    if (!time.trim()) return "Time is required."
    if (!date?.trim()) return null

    if (isBeforeMinimumNotice(date, time, minimumNoticeHours, now)) {
        const hours = minimumNoticeHours ?? 0
        if (hours > 0) {
            return `Please choose a time at least ${hours} hours from now.`
        }
        return "Please choose a time in the future."
    }

    if (constraints) {
        if (!isTimeWithinInclusiveRange(time, constraints.startTz, constraints.endTz)) {
            const fmt = formatTime ?? ((tz: string) => tz)
            return (
                outOfRangeMessage
                ?? `Please choose a time between ${fmt(constraints.startTz)} and ${fmt(constraints.endTz)}.`
            )
        }
    }

    return null
}
