"use client"

import { useState } from "react"
import { FoodTruckPackageInfo, FoodTruckInfo } from "@/lib/foodTruck"

type Props = {
    item: FoodTruckPackageInfo
    addOns: FoodTruckInfo["addOns"]
    meta: FoodTruckInfo["meta"]
}

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

function fmtWhole(dollars: number) {
    return dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
}

type CalcRowProps = {
    label: string
    value: string
    isTotal?: boolean
    muted?: boolean
}

function CalcRow({ label, value, isTotal, muted }: CalcRowProps) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-4 mt-2 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-stone-800 text-lg uppercase tracking-wide">Estimated Total</span>
                <span className="font-extrabold text-zestia-red-500 text-2xl">{value}</span>
            </div>
        )
    }
    return (
        <div className="flex items-center justify-between py-2 border-b border-stone-100">
            <span className={`text-sm ${muted ? "text-stone-400" : "text-stone-600"}`}>{label}</span>
            <span className={`text-sm font-semibold ${muted ? "text-stone-400" : "text-stone-700"}`}>{value}</span>
        </div>
    )
}

export default function BookingCalculator({ item, addOns, meta }: Props) {
    const [guestsStr, setGuestsStr] = useState("50")
    const [selectedAddOns, setSelectedAddOns] = useState<Set<string>>(new Set())
    const [extraHours, setExtraHours] = useState(0)

    function toggleAddOn(name: string) {
        setSelectedAddOns((prev) => {
            const next = new Set(prev)
            next.has(name) ? next.delete(name) : next.add(name)
            return next
        })
    }

    const guests = parseInt(guestsStr) || 0
    const safeGuests = Math.max(1, guests)

    // Omit add-ons already covered by the package (e.g. drinks included in Package 3)
    const packageIncludesDrinks = item.includes.some((i) =>
        i.item.toLowerCase().includes("water") || i.item.toLowerCase().includes("soda")
    )
    const visibleAddOns = packageIncludesDrinks
        ? addOns.filter((a) => !a.item.toLowerCase().includes("water") && !a.item.toLowerCase().includes("soda"))
        : addOns

    const addOnSubtotalCents = visibleAddOns
        .filter((a) => selectedAddOns.has(a.item))
        .reduce((sum, a) => sum + a.pricePerPerson, 0)

    const perPersonBaseCents = item.basePricePerPerson + addOnSubtotalCents
    const foodSubtotalCents = perPersonBaseCents * safeGuests
    const serviceFeeCents = foodSubtotalCents * (meta.serviceFee / 100)
    const taxCents = (foodSubtotalCents + serviceFeeCents) * (meta.salesTax / 100)
    const extraHoursCents = extraHours * meta.additionalHoursRate
    const rawTotalCents = foodSubtotalCents + serviceFeeCents + taxCents + extraHoursCents
    const grandTotalDollars = Math.ceil(rawTotalCents / 100)

    const belowMinimum = rawTotalCents < meta.minimumBookingFee

    return (
        <div className="bg-white rounded-xl border border-stone-200 p-6">
            {/* Header */}
            <div className="mb-6">
                <p className="text-xs font-extrabold uppercase tracking-widest text-stone-400 mb-1">
                    Estimate your cost
                </p>
                <h3 className="text-zestia-red-500 font-extrabold text-2xl">Booking Calculator</h3>
            </div>

            {/* Row layout on md+: inputs left, breakdown right */}
            <div className="flex flex-col md:flex-row md:gap-12">

                {/* Inputs */}
                <div className="flex-1 space-y-5">
                    {/* Guest count */}
                    <div className="space-y-1">
                        <label className="text-sm font-extrabold text-stone-700 uppercase tracking-wide">
                            Number of guests
                        </label>
                        <input
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            value={guestsStr}
                            onChange={(e) => setGuestsStr(e.target.value.replace(/[^0-9]/g, ""))}
                            className="w-full border border-stone-200 rounded-lg px-4 py-3 text-stone-800 font-semibold text-lg focus:outline-none focus:ring-2 focus:ring-zestia-red-500 focus:border-transparent"
                        />
                    </div>

                    {/* Add-ons */}
                    {visibleAddOns.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-sm font-extrabold text-stone-700 uppercase tracking-wide">Add-ons</p>
                            <div className="space-y-2">
                                {visibleAddOns.map((addOn) => {
                                    const checked = selectedAddOns.has(addOn.item)
                                    return (
                                        <label
                                            key={addOn.item}
                                            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-lg border cursor-pointer select-none transition-colors duration-150 ${checked
                                                ? "border-zestia-red-500 bg-red-50"
                                                : "border-stone-200 hover:border-stone-300"
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleAddOn(addOn.item)}
                                                    className="accent-zestia-red-500 w-4 h-4 shrink-0"
                                                />
                                                <span className={`text-sm font-semibold ${checked ? "text-zestia-red-500" : "text-stone-600"}`}>
                                                    {addOn.item}
                                                </span>
                                            </div>
                                            <span className="text-sm text-stone-400 shrink-0">
                                                +{fmt(addOn.pricePerPerson)}/person
                                            </span>
                                        </label>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* Extra hours */}
                    <div className="space-y-1">
                        <label className="text-sm font-extrabold text-stone-700 uppercase tracking-wide">
                            Additional hours
                            <span className="ml-2 text-stone-400 font-normal normal-case">
                                (beyond {meta.defaultServiceHours} included)
                            </span>
                        </label>
                        <div className="flex items-center gap-3">
                            <button
                                onClick={() => setExtraHours(Math.max(0, extraHours - 1))}
                                className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                                aria-label="Decrease hours"
                            >
                                −
                            </button>
                            <span className="text-stone-800 font-extrabold text-xl w-8 text-center">{extraHours}</span>
                            <button
                                onClick={() => setExtraHours(extraHours + 1)}
                                className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                                aria-label="Increase hours"
                            >
                                +
                            </button>
                            <span className="text-sm text-stone-400">
                                {extraHours > 0 ? `+${fmt(extraHoursCents)} total` : `${fmt(meta.additionalHoursRate)}/hr`}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Divider — horizontal on mobile, vertical on md+ */}
                <div className="my-6 md:my-0 border-t md:border-t-0 md:border-l border-stone-100" />

                {/* Breakdown + footer */}
                <div className="flex-1 flex flex-col justify-between gap-6">
                    <div className="space-y-0">
                        <CalcRow
                            label={`Food subtotal (${safeGuests} guests × ${fmt(perPersonBaseCents)}/person)`}
                            value={fmt(foodSubtotalCents)}
                        />
                        <CalcRow
                            label={`Service fee (${meta.serviceFee}%)`}
                            value={fmt(serviceFeeCents)}
                        />
                        <CalcRow
                            label={`Sales tax (${meta.salesTax}%)`}
                            value={fmt(taxCents)}
                        />
                        {extraHours > 0 && (
                            <CalcRow
                                label={`Additional hours (${extraHours} × ${fmt(meta.additionalHoursRate)}/hr)`}
                                value={fmt(extraHoursCents)}
                            />
                        )}
                        <CalcRow isTotal value={fmtWhole(grandTotalDollars)} label="" />
                    </div>

                    {/* Below-minimum warning */}
                    {belowMinimum && (
                        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-sm text-amber-700">
                            <span className="font-extrabold">Heads up:</span> This estimate is below our{" "}
                            <span className="font-semibold">{fmt(meta.minimumBookingFee)} minimum booking</span>.
                            The minimum booking amount is required to rent out our food truck. Contact us below to discuss your specific needs!
                        </div>
                    )}

                    <div className="text-xs text-stone-400 leading-relaxed space-y-1 pt-2 border-t border-stone-100">
                        <p>This is an estimate only. Final pricing is confirmed at time of booking.</p>
                        <p>· {fmt(meta.dateHoldDeposit)} refundable deposit required to hold your date</p>
                        <p>· {fmt(meta.minimumBookingFee)} minimum booking applies</p>
                        <p>· {meta.defaultServiceHours} hours of service included · {fmt(meta.additionalHoursRate)}/hr after</p>
                    </div>
                </div>

            </div>
        </div>
    )
}
