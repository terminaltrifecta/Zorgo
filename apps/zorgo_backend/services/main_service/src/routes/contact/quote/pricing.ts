import type { FranchiseFeatureConfig } from "@zorgo/universal/franchiseFeatureConfigs";
import type { FoodTruckQuoteBody } from "../types";

export type FoodTruckConfig = FranchiseFeatureConfig<"food_truck">;

/** Thrown when a quote names an add-on the franchise doesn't sell. */
export class UnknownAddOnError extends Error {
  constructor(public readonly key: string) {
    super(`unknown food truck add-on: ${key}`);
    this.name = "UnknownAddOnError";
  }
}

export interface QuoteAddOnLine {
  key: string;
  label: string;
  pricePerPersonCents: number;
}

export interface QuotePricing {
  guests: number;
  extraHours: number;
  addOns: QuoteAddOnLine[];
  perPersonCents: number;
  extraHoursCents: number;
  subtotalCents: number;
  serviceFeeCents: number;
  taxCents: number;
  rawTotalCents: number;
  estimatedTotalDollars: number;
  // Echoed from config so the quote email can print "Base price", "Service fee
  // (15%)" etc. without importing the config itself. The email renders a
  // pricing object; it no longer asks a module for constants.
  basePricePerPersonCents: number;
  defaultServiceHours: number;
  additionalHourRateCents: number;
  serviceFeePercent: number;
  salesTaxPercent: number;
  minimumBookingFeeCents: number;
  meetsMinimum: boolean;
}

function extraHoursFromTimes(start: string, end: string, included: number): number {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  const totalHours = ((eh ?? 0) * 60 + (em ?? 0) - ((sh ?? 0) * 60 + (sm ?? 0))) / 60;
  return Math.max(0, Math.round(totalHours - included));
}

/**
 * Resolve the selected add-on keys against the franchise's catalog.
 *
 * Throws on an unknown key rather than skipping it. The old map keyed on the
 * add-on's *display name* and fell back to `?? 0`, so renaming an add-on on the
 * site quietly priced it at $0 in the quote email — the customer saw one number
 * and staff saw another, with no error anywhere. `key` is the wire value now,
 * and an unrecognized one is a 400, not a discount.
 */
function resolveAddOns(keys: string[], config: FoodTruckConfig): QuoteAddOnLine[] {
  return keys.map((key) => {
    const addOn = config.add_ons.find((a) => a.key === key);
    if (!addOn) throw new UnknownAddOnError(key);
    return {
      key: addOn.key,
      label: addOn.label,
      pricePerPersonCents: addOn.price_per_person_cents,
    };
  });
}

export function getQuotePricing(q: FoodTruckQuoteBody, config: FoodTruckConfig): QuotePricing {
  const guests = Number.isFinite(q.guests) ? Math.max(1, q.guests) : 1;
  const extraHours =
    q.startTime && q.endTime
      ? extraHoursFromTimes(q.startTime, q.endTime, config.default_service_hours)
      : Number.isFinite(q.extraHours)
        ? Math.max(0, q.extraHours)
        : 0;

  const addOns = resolveAddOns(Array.isArray(q.addOns) ? q.addOns : [], config);
  const perPersonCents =
    config.base_price_per_person_cents +
    addOns.reduce((sum, a) => sum + a.pricePerPersonCents, 0);

  const extraHoursCents = extraHours * config.additional_hour_rate_cents;
  const subtotalCents = perPersonCents * guests + extraHoursCents;
  const serviceFeeCents = Math.round(subtotalCents * (config.service_fee_percent / 100));
  const taxCents = Math.round((subtotalCents + serviceFeeCents) * (config.sales_tax_percent / 100));
  const rawTotalCents = subtotalCents + serviceFeeCents + taxCents;

  return {
    guests,
    extraHours,
    addOns,
    perPersonCents,
    extraHoursCents,
    subtotalCents,
    serviceFeeCents,
    taxCents,
    rawTotalCents,
    estimatedTotalDollars: Math.ceil(rawTotalCents / 100),
    basePricePerPersonCents: config.base_price_per_person_cents,
    defaultServiceHours: config.default_service_hours,
    additionalHourRateCents: config.additional_hour_rate_cents,
    serviceFeePercent: config.service_fee_percent,
    salesTaxPercent: config.sales_tax_percent,
    minimumBookingFeeCents: config.minimum_booking_fee_cents,
    // The site hides the contact fields below this threshold; the server checks
    // it too so a crafted POST can't book under the minimum.
    meetsMinimum: rawTotalCents >= config.minimum_booking_fee_cents,
  };
}
