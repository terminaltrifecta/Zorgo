export function padTime(value: number) {
    return value.toString().padStart(2, "0")
}

export function getTodayDateString(now = new Date()) {
    const year = now.getFullYear()
    const month = padTime(now.getMonth() + 1)
    const day = padTime(now.getDate())
    return `${year}-${month}-${day}`
}

export function getCurrentTimeString(now = new Date()) {
    return `${padTime(now.getHours())}:${padTime(now.getMinutes())}`
}


export function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

/** Unwrap single-select ClickableField values so conditions can use scalar comparisons. */
export function normalizeConditionValues(values: Record<string, unknown>): Record<string, unknown> {
    const normalized: Record<string, unknown> = {}

    for (const [key, value] of Object.entries(values)) {
        if (Array.isArray(value) && value.every(item => typeof item === "string")) {
            normalized[key] = value.length === 1 ? value[0] : value.length === 0 ? undefined : value
        } else {
            normalized[key] = value
        }
    }

    return normalized
}
