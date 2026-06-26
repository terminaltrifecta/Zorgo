"use client"
import { useField, useRegisterField } from "@zorgo-website-core/src/components/Form"
import { foodTruckInfo } from "@/lib/foodTruck"

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

const btnClass =
    "w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"

export default function FoodTruckAdditionalHours() {
    const { meta } = foodTruckInfo
    useRegisterField<number>({ name: "extraHours", required: false, initialValue: 0 })
    const { value, setValue } = useField<number>("extraHours")
    const hours = value ?? 0
    const total = hours * meta.additionalHoursRate

    return (
        <div className="space-y-1">
            <p className="text-sm font-semibold text-stone-500 uppercase tracking-widest">
                Additional hours
                <span className="ml-2 text-stone-400 font-normal normal-case text-xs">
                    (beyond {meta.defaultServiceHours} hrs included)
                </span>
            </p>
            <div className="flex items-center gap-3">
                <button type="button" onClick={() => setValue(Math.max(0, hours - 1))} className={btnClass} aria-label="Decrease hours">−</button>
                <span className="text-stone-800 font-extrabold text-xl w-8 text-center">{hours}</span>
                <button type="button" onClick={() => setValue(hours + 1)} className={btnClass} aria-label="Increase hours">+</button>
                <span className="text-sm text-stone-400">
                    {hours > 0 ? `+${fmt(total)} total` : `${fmt(meta.additionalHoursRate)}/hr`}
                </span>
            </div>
        </div>
    )
}
