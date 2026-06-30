import type { FoodTruckQuoteBody } from "../types"

const BASE_PRICE_PER_PERSON_CENTS = 1600
const DEFAULT_SERVICE_HOURS = 3
const SERVICE_FEE_PERCENT = 15
const SALES_TAX_PERCENT = 6
const ADDITIONAL_HOUR_RATE_CENTS = 15000

// TODO: ZOR-272
const ADD_ON_PRICE_MAP: Record<string, number> = {
  "Greek Fries": 200,
  "Bottled Water or Soda": 250,
  "Hummus + Side of Pita Chips": 300,
  "Greek Salad": 300,
  "Bowls": 300,
}

export function getBasePricePerPersonCents() {
  return BASE_PRICE_PER_PERSON_CENTS
}

export function getDefaultServiceHours() {
  return DEFAULT_SERVICE_HOURS
}

export function getAdditionalHourRateCents() {
  return ADDITIONAL_HOUR_RATE_CENTS
}

export function getServiceFeePercent() {
  return SERVICE_FEE_PERCENT
}

export function getSalesTaxPercent() {
  return SALES_TAX_PERCENT
}

export function getPerPersonCents(addOns: string[]): number {
  const addOnSubtotal = addOns.reduce((sum, addOn) => sum + (ADD_ON_PRICE_MAP[addOn] ?? 0), 0)
  return BASE_PRICE_PER_PERSON_CENTS + addOnSubtotal
}

export function getAddOnPriceCents(addOn: string): number {
  return ADD_ON_PRICE_MAP[addOn] ?? 0
}

function extraHoursFromTimes(start: string, end: string): number {
  const [sh, sm] = start.split(":").map(Number)
  const [eh, em] = end.split(":").map(Number)
  const totalHours = (eh * 60 + em - (sh * 60 + sm)) / 60
  return Math.max(0, Math.round(totalHours - DEFAULT_SERVICE_HOURS))
}

export function getQuotePricing(q: FoodTruckQuoteBody) {
  const guests = Number.isFinite(q.guests) ? Math.max(1, q.guests) : 1
  const extraHours = (q.startTime && q.endTime)
    ? extraHoursFromTimes(q.startTime, q.endTime)
    : (Number.isFinite(q.extraHours) ? Math.max(0, q.extraHours) : 0)
  const perPersonCents = getPerPersonCents(Array.isArray(q.addOns) ? q.addOns : [])
  const extraHoursCents = extraHours * ADDITIONAL_HOUR_RATE_CENTS
  const subtotalCents = perPersonCents * guests + extraHoursCents
  const serviceFeeCents = Math.round(subtotalCents * (SERVICE_FEE_PERCENT / 100))
  const taxCents = Math.round((subtotalCents + serviceFeeCents) * (SALES_TAX_PERCENT / 100))
  const rawTotalCents = subtotalCents + serviceFeeCents + taxCents
  const estimatedTotalDollars = Math.ceil(rawTotalCents / 100)

  return {
    guests,
    extraHours,
    perPersonCents,
    extraHoursCents,
    subtotalCents,
    serviceFeeCents,
    taxCents,
    rawTotalCents,
    estimatedTotalDollars,
  }
}
