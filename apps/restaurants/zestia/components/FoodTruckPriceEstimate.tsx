"use client"
import { useFormValues } from "@zorgo-website-core/src/components/Form"
import { foodTruckInfo, foodTruckBase } from "@/lib/foodTruck"

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

function fmtWhole(dollars: number) {
    return dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
}

export function computeFoodTruckTotal(values: Record<string, unknown>) {
    const { meta, addOns } = foodTruckInfo
    const { basePricePerPerson } = foodTruckBase
    const guests = Math.max(1, Number(values.guestCount) || 1)
    const selectedAddOns = (values.addOns as string[] | undefined) ?? []
    const extraHours = Number(values.extraHours) || 0

    const addOnCents = addOns
        .filter(a => selectedAddOns.includes(a.item))
        .reduce((sum, a) => sum + a.pricePerPerson, 0)

    const perPerson = basePricePerPerson + addOnCents
    const foodSubtotal = perPerson * guests
    const serviceFee = foodSubtotal * (meta.serviceFee / 100)
    const tax = (foodSubtotal + serviceFee) * (meta.salesTax / 100)
    const extraHoursCents = extraHours * meta.additionalHoursRate
    const rawTotal = foodSubtotal + serviceFee + tax + extraHoursCents

    return { guests, perPerson, foodSubtotal, serviceFee, tax, extraHours, extraHoursCents, rawTotal, grandTotal: Math.ceil(rawTotal / 100) }
}

type CalcRowProps = { label: string; value: string; isTotal?: boolean }

function CalcRow({ label, value, isTotal }: CalcRowProps) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-stone-800 text-base uppercase tracking-wide">Estimated Total</span>
                <span className="font-extrabold text-zestia-red-500 text-xl">{value}</span>
            </div>
        )
    }
    return (
        <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
            <span className="text-xs text-stone-500">{label}</span>
            <span className="text-xs font-semibold text-stone-700">{value}</span>
        </div>
    )
}

export default function FoodTruckPriceEstimate() {
    const values = useFormValues()
    const { meta } = foodTruckInfo
    const { guests, perPerson, foodSubtotal, serviceFee, tax, extraHours, extraHoursCents, rawTotal, grandTotal } =
        computeFoodTruckTotal(values)

    return (
        <div className="bg-stone-50 rounded-xl border border-stone-200 p-4">
            <CalcRow label={`Food subtotal (${guests} × ${fmt(perPerson)}/person)`} value={fmt(foodSubtotal)} />
            <CalcRow label={`Service fee (${meta.serviceFee}%)`} value={fmt(serviceFee)} />
            <CalcRow label={`Sales tax (${meta.salesTax}%)`} value={fmt(tax)} />
            {extraHours > 0 && (
                <CalcRow
                    label={`Extra hours (${extraHours} × ${fmt(meta.additionalHoursRate)}/hr)`}
                    value={fmt(extraHoursCents)}
                />
            )}
            <CalcRow isTotal value={fmtWhole(grandTotal)} label="" />
            <p className="text-xs text-stone-400 pt-3 leading-relaxed">
                Final pricing confirmed at booking. {fmt(meta.dateHoldDeposit)} deposit required to hold your date; credited towards your final invoice.
            </p>
        </div>
    )
}
