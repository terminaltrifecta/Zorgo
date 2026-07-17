function parseTime(time: string): Date {
    const trimmed = time.trim()
    return new Date(trimmed.includes("T") ? trimmed : `1970-01-01T${trimmed}`)
}

function timeToMinutes(time: string): number | null {
    const parsed = parseTime(time)
    if (Number.isNaN(parsed.getTime())) return null
    return parsed.getHours() * 60 + parsed.getMinutes()
}

export interface TimeConstraints {
    startTz: string
    endTz: string
}

export function isTimeWithinInclusiveRange(
    value: string,
    startTz: string,
    endTz: string
): boolean {
    const minutes = timeToMinutes(value)
    const start = timeToMinutes(startTz)
    const end = timeToMinutes(endTz)
    if (minutes === null || start === null || end === null) return false
    return minutes >= start && minutes <= end
}
