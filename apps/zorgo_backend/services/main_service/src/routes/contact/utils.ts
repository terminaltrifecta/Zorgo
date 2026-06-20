import { CORS_HEADERS, CONTACT_EMAIL, FOOD_TRUCK_EMAIL } from "./constants"

export function normalizeFormField(value: unknown): string {
  if (Array.isArray(value)) return normalizeFormField(value[0])
  if (value == null) return ""
  return String(value).trim()
}

export function recipientForCategory(category: unknown): string {
  const c = normalizeFormField(category).toLowerCase()
  if (c === "food truck" || c.startsWith("food truck")) return FOOD_TRUCK_EMAIL
  return CONTACT_EMAIL
}

export function setCors(res: any) {
  Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v))
}

export function fmtDate(raw: string): string {
  if (!raw) return raw
  const [y, mo, d] = raw.split("-")
  return `${mo}/${d}/${y}`
}

export function fmtTime(raw: string): string {
  if (!raw) return raw
  const [hStr, mStr] = raw.split(":")
  const h = parseInt(hStr)
  const period = h >= 12 ? "PM" : "AM"
  const hour = h % 12 || 12
  return `${hour}:${mStr} ${period}`
}

export function addHoursToTime(raw: string, hoursToAdd: number): string {
  if (!raw) return raw
  const [hStr, mStr] = raw.split(":")
  const hours = Number(hStr)
  const minutes = Number(mStr)
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(hoursToAdd)) return raw

  const totalMinutes = (hours * 60) + minutes + Math.round(hoursToAdd * 60)
  const wrappedMinutes = ((totalMinutes % 1440) + 1440) % 1440
  const nextHours = Math.floor(wrappedMinutes / 60)
  const nextMinutes = wrappedMinutes % 60

  return `${String(nextHours).padStart(2, "0")}:${String(nextMinutes).padStart(2, "0")}`
}

export function fmtCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

export function fmtDollars(dollars: number): string {
  return dollars.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  })
}
