import type { FoodTruckQuoteBody } from "../types"

export const DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW: FoodTruckQuoteBody = {
  type: "foodTruckInquiry",
  firstName: "Jane",
  lastName: "Doe",
  email: "jane@example.com",
  phone: "(586) 313-2480",
  eventType: "Private Party",
  eventDate: "2026-05-10",
  startTime: "17:30",
  endTime: "21:30",
  eventLocation: "123 Main St, Detroit, MI",
  guests: 80,
  addOns: ["greek_salad"], // add-on *keys* — see FoodTruckConfig
  extraHours: 1,
  estimatedTotalCents: 247535,
  estimatedTotalDollars: 2476,
  notes: "Parking lot behind venue",
}

export function isValidFoodTruckQuoteBody(body: any): body is FoodTruckQuoteBody {
  return !!body
    && body.type === "foodTruckInquiry"
    && typeof body.firstName === "string"
    && typeof body.lastName === "string"
    && typeof body.email === "string"
}

function firstQueryValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return firstQueryValue(value[0])
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed : undefined
}

function numberFromQuery(value: unknown, fallback: number): number {
  const raw = firstQueryValue(value)
  if (!raw) return fallback
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : fallback
}

function stringListFromQuery(value: unknown, fallback: string[]): string[] {
  const raw = firstQueryValue(value)
  if (!raw) return fallback
  return raw.split(",").map(part => part.trim()).filter(Boolean)
}

export function previewQuoteFromQuery(query: any): FoodTruckQuoteBody {
  return {
    type: "foodTruckInquiry",
    firstName: firstQueryValue(query.firstName) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.firstName,
    lastName: firstQueryValue(query.lastName) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.lastName,
    email: firstQueryValue(query.email) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.email,
    phone: firstQueryValue(query.phone) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.phone,
    eventType: firstQueryValue(query.eventType) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.eventType,
    eventDate: firstQueryValue(query.eventDate) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.eventDate,
    startTime: firstQueryValue(query.startTime) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.startTime,
    endTime: firstQueryValue(query.endTime) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.endTime,
    eventLocation: firstQueryValue(query.eventLocation) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.eventLocation,
    guests: numberFromQuery(query.guests, DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.guests),
    addOns: stringListFromQuery(query.addOns, DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.addOns),
    extraHours: numberFromQuery(query.extraHours, DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.extraHours),
    estimatedTotalCents: numberFromQuery(query.estimatedTotalCents, DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.estimatedTotalCents),
    estimatedTotalDollars: numberFromQuery(query.estimatedTotalDollars, DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.estimatedTotalDollars),
    notes: firstQueryValue(query.notes) ?? DEFAULT_FOOD_TRUCK_QUOTE_PREVIEW.notes,
  }
}
