import { useEffect } from "react";
import { useFormStore } from "@zorgo/universal/store/FormStore";
import FieldLabel from "./FieldLabel";
import { fmt } from "../utils";
import { inputClass } from "../constants";
import { useStore } from "zustand";

export default function AdditionalHoursField({
    includedHours,
    hourlyRateCents,
    label = "Additional hours",
}: {
    includedHours: number;
    hourlyRateCents: number;
    label?: string;
}) {
    const store = useFormStore()
    const value = useStore(store, s => s.values.additionalHours)
    const setValue = useStore(store, s => s.setValue)
    const clearError = useStore(store, s => s.clearError)
    const registerField = useStore(store, s => s.registerField)
    const validateField = useStore(store, s => s.validateField)

    useEffect(() => {
        return registerField({
            name: "additionalHours",
            validate: (value) => Number(value) >= 0 ? null : "Additional hours cannot be negative.",
        })
    }, [registerField])

    return (
        <div className="space-y-1">
            <FieldLabel>
                {label}
                <span className="ml-2 text-stone-400 font-normal normal-case text-xs">
                    (beyond {includedHours} hrs included)
                </span>
            </FieldLabel>
            <div className="flex items-center gap-3">
                <button
                    type="button"
                    onClick={() => setValue("additionalHours", Math.max(0, value - 1))}
                    className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                    aria-label="Decrease hours"
                >
                    -
                </button>
                <span className="text-stone-800 font-extrabold text-xl w-8 text-center">{value}</span>
                <button
                    type="button"
                    onClick={() => setValue("additionalHours", value + 1)}
                    className="w-10 h-10 rounded-full border border-stone-200 text-stone-600 font-bold text-lg flex items-center justify-center hover:border-zestia-red-500 hover:text-zestia-red-500 transition-colors"
                    aria-label="Increase hours"
                >
                    +
                </button>
                <span className="text-sm text-stone-400">
                    {value > 0 ? `+${fmt(value * hourlyRateCents)} total` : `${fmt(hourlyRateCents)}/hr`}
                </span>
            </div>
        </div>
    )
}

