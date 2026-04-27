import { FoodTruckPackageInfo, FoodTruckInfo } from "@/lib/foodTruck"

type Props = {
    item: FoodTruckPackageInfo
    meta: FoodTruckInfo["meta"]
}

function fmt(cents: number) {
    return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })
}

function fmtWhole(dollars: number) {
    return dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })
}

type BreakdownRowProps = {
    label: string
    value: string
    isTotal?: boolean
    prefix?: string
}

function BreakdownRow({ label, value, isTotal, prefix = "+" }: BreakdownRowProps) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-stone-800 text-lg uppercase tracking-wide">Total</span>
                <span className="font-extrabold text-zestia-red-500 text-2xl">{value}</span>
            </div>
        )
    }
    return (
        <div className="flex items-center justify-between py-2 border-b border-stone-100">
            <span className="text-stone-500 text-sm">
                <span className="text-stone-300 mr-2 font-mono">{prefix}</span>
                {label}
            </span>
            <span className="text-stone-700 font-semibold text-sm">{value}</span>
        </div>
    )
}

export default function PricingBreakdown({ item, meta }: Props) {
    const baseCents = item.basePricePerPerson
    const serviceFeeCents = baseCents * (meta.serviceFee / 100)
    const taxCents = (baseCents + serviceFeeCents) * (meta.salesTax / 100)
    const rawTotalCents = baseCents + serviceFeeCents + taxCents
    const totalPerPersonDollars = Math.ceil(rawTotalCents / 100)

    return (
        <div className="space-y-8">
            {/* Headline */}
            <div className="flex items-end gap-3">
                <span className="text-zestia-red-500 font-extrabold text-6xl md:text-7xl leading-none">
                    {fmtWhole(totalPerPersonDollars)}
                </span>
                <span className="text-stone-400 font-bold text-xl mb-2">/ person</span>
            </div>

            {/* Receipt breakdown */}
            <div className="bg-white rounded-xl border border-stone-200 p-6 max-w-xl">
                <p className="text-xs font-extrabold uppercase tracking-widest text-stone-400 mb-4">
                    How we get there
                </p>
                <BreakdownRow
                    label={`Base package price`}
                    value={fmt(baseCents)}
                    prefix=" "
                />
                <BreakdownRow
                    label={`Service fee (${meta.serviceFee}%)`}
                    value={fmt(serviceFeeCents)}
                />
                <BreakdownRow
                    label={`Sales tax (${meta.salesTax}%)`}
                    value={fmt(taxCents)}
                />
                <BreakdownRow
                    label=""
                    value={fmtWhole(totalPerPersonDollars)}
                    isTotal
                />
            </div>

        </div>
    )
}
