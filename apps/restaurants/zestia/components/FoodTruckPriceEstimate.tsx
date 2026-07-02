"use client"
import { useFormValues } from "@zorgo-website-core/src/components/Form"
import { foodTruckInfo, foodTruckBase } from "@/lib/foodTruck"

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

// eventually, make this use the same price calc logic as a regular order
// should be done once we redo backend to account for different types of 
// catering orders, like the food truck one'


function extraHoursFromTimes(start: string, end: string, included: number): number {
    const [sh, sm] = start.split(":").map(Number)
    const [eh, em] = end.split(":").map(Number)
    const totalHours = ((eh ?? 0) * 60 + (em ?? 0) - ((sh ?? 0) * 60 + (sm ?? 0))) / 60
    return Math.max(0, Math.round(totalHours - included))
}

export function computeFoodTruckTotal(values: Record<string, unknown>) {
    const { meta, addOns } = foodTruckInfo
    const { basePricePerPerson } = foodTruckBase
    const guests = Math.max(1, Number(values.guestCount) || 1)
    const selectedAddOns = (values.addOns as string[] | undefined) ?? []
    const startTime = values.startTime as string | undefined
    const endTime = values.endTime as string | undefined
    const extraHours = (startTime && endTime)
        ? extraHoursFromTimes(startTime, endTime, meta.defaultServiceHours)
        : 0

    const addOnCents = addOns
        .filter(a => selectedAddOns.includes(a.item))
        .reduce((sum, a) => sum + a.pricePerPerson, 0)

    const perPerson = basePricePerPerson + addOnCents
    const extraHoursCents = extraHours * meta.additionalHoursRate
    const subtotal = perPerson * guests + extraHoursCents
    const serviceFee = Math.round(subtotal * 0.15)
    const tax = Math.round((subtotal + serviceFee) * 0.06)
    const rawTotal = subtotal + serviceFee + tax

    return { guests, perPerson, subtotal, serviceFee, tax, extraHours, extraHoursCents, rawTotal, grandTotal: Math.ceil(rawTotal / 100) }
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
    const { guests, perPerson, serviceFee, tax, extraHours, extraHoursCents, rawTotal } =
        computeFoodTruckTotal(values)

    return (
        <div className="bg-stone-50 rounded-xl border border-stone-200 p-4">
            <CalcRow label={`Food (${guests} × ${fmt(perPerson)}/person)`} value={fmt(perPerson * guests)} />
            {extraHours > 0 && (
                <CalcRow
                    label={`Extra hours (${extraHours} × ${fmt(meta.additionalHoursRate)}/hr)`}
                    value={fmt(extraHoursCents)}
                />
            )}
            <CalcRow label={`Service fee (${meta.serviceFee}%)`} value={fmt(serviceFee)} />
            <CalcRow label={`Sales tax (${meta.salesTax}%)`} value={fmt(tax)} />
            <CalcRow isTotal value={fmt(rawTotal)} label="" />
            <p className="text-xs text-stone-400 pt-3 leading-relaxed">
                Final pricing confirmed at booking. {fmt(meta.dateHoldDeposit)} deposit required to hold your date; credited towards your final invoice.
            </p>
            <p className="text-xs text-stone-400 pt-3 leading-relaxed">
                First three hours of food truck service are included in the base price. Additional hours are rounded to the nearest hour and billed at $150/hour.
            </p>
        </div>
    )
}
