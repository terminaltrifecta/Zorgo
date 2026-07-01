import type { FoodTruckQuoteBody } from "../types"
import {
  getAdditionalHourRateCents,
  getAddOnPriceCents,
  getBasePricePerPersonCents,
  getDefaultServiceHours,
  getQuotePricing,
  getSalesTaxPercent,
  getServiceFeePercent,
} from "../quote/pricing"
import { addHoursToTime, fmtCents, fmtDate, fmtTime } from "../utils"
import { emailHighlightRow, emailInvoiceRow, emailRow, emailSection, emailShell } from "./primitives"

export function buildFoodTruckQuoteEmail(q: FoodTruckQuoteBody): string {
  const selectedAddOns = Array.isArray(q.addOns) ? q.addOns : []
  const addOnRows = selectedAddOns.length > 0
    ? selectedAddOns
      .map((addOn, index) => emailInvoiceRow(
        index === 0 ? "Add-ons" : "",
        `${addOn} (+${fmtCents(getAddOnPriceCents(addOn))} per-person)`,
        fmtCents(getAddOnPriceCents(addOn)),
        index === selectedAddOns.length - 1,
      ))
      .join("")
    : emailRow("Add-ons", "None", true)

  const pricing = getQuotePricing(q)
  const serviceHoursDefault = getDefaultServiceHours()
  const totalHours = serviceHoursDefault + pricing.extraHours
  const endTime = addHoursToTime(q.startTime, totalHours)

  const body = `
    <tr><td style="height:8px;"></td></tr>

    ${emailSection("Contact", `
      ${emailRow("Name", `${q.firstName} ${q.lastName}`)}
      ${emailRow("Email", `<a href="mailto:${q.email}" style="color:#c0392b;text-decoration:none;">${q.email}</a>`)}
      ${emailRow("Phone", `<a href="tel:${q.phone}" style="color:#c0392b;text-decoration:none;">${q.phone}</a>`, true)}
    `)}

    ${emailSection("Event Details", `
      ${emailRow("Event type", q.eventType)}
      ${emailRow("Date", fmtDate(q.eventDate))}
      ${emailRow("Start time", fmtTime(q.startTime))}
      ${emailRow("End time", fmtTime(endTime))}
      ${emailRow("Location", q.eventLocation, true)}
    `)}

    ${emailSection("Menu", `
      ${emailRow("Guests", String(pricing.guests))}
      ${emailInvoiceRow("Base price", `Base package per person`, `${fmtCents(getBasePricePerPersonCents())}/person`)}
      ${addOnRows}
      ${emailInvoiceRow("Per-person total", `${fmtCents(getBasePricePerPersonCents())}${selectedAddOns.length > 0 ? ` + ${selectedAddOns.map(addOn => fmtCents(getAddOnPriceCents(addOn))).join(" + ")}` : ""}`, `${fmtCents(pricing.perPersonCents)}/person`, true)}
    `)}

    ${emailSection("Estimate", `
      ${emailInvoiceRow("Food", `${pricing.guests} × ${fmtCents(pricing.perPersonCents)}`, fmtCents(pricing.perPersonCents * pricing.guests))}
      ${pricing.extraHours > 0 ? emailInvoiceRow("Additional hours", `${pricing.extraHours} × ${fmtCents(getAdditionalHourRateCents())}`, fmtCents(pricing.extraHoursCents)) : ""}
      ${pricing.extraHours > 0 ? emailInvoiceRow("Subtotal", `${fmtCents(pricing.perPersonCents * pricing.guests)} + ${fmtCents(pricing.extraHoursCents)}`, fmtCents(pricing.subtotalCents)) : ""}
      ${emailInvoiceRow("Service fee", `${getServiceFeePercent()}% of subtotal`, fmtCents(pricing.serviceFeeCents))}
      ${emailInvoiceRow("Sales tax", `${getSalesTaxPercent()}% of subtotal + service fee`, fmtCents(pricing.taxCents))}
      ${emailHighlightRow("Estimated Total", fmtCents(pricing.rawTotalCents))}
    `)}

    ${q.notes ? emailSection("Additional Notes", `
      ${emailRow("Notes", q.notes, true)}
    `) : ""}

    <tr><td style="height:32px;"></td></tr>
  `

  const subjectLine = `${q.firstName} ${q.lastName} — Food Truck Quote`
  return emailShell(subjectLine, "[Food Truck Quote]", subjectLine, body)
}
