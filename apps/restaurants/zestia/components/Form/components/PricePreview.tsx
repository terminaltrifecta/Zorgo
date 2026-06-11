// Form/components/PerPersonSummary.tsx
import useFormValues from "../hooks/useFormValues"

interface SummaryItem {
    id: string
    name: string
    priceCents: number
    isBase?: boolean
}

interface PerPersonSummaryProps {
    items: SummaryItem[]
    guestCountFieldId?: string
    selectionsFieldId?: string
    className?: string
}

type CalcRowProps = { label: string; value: string; isTotal?: boolean }

function CalcRow({ label, value, isTotal }: CalcRowProps) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-stone-800 text-base uppercase tracking-wide">Per-Person Cost</span>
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

function fmt(cents: number): string {
    return `$${(cents / 100).toFixed(2)}`
}

export default function PerPersonSummary({
    items,
    guestCountFieldId = "guestCount",
    selectionsFieldId = "cateringItemOptions",
    className,
}: PerPersonSummaryProps) {
    const values = useFormValues()
    const selected = (values[selectionsFieldId] as string[] | undefined) ?? []
    const guestCount = (values[guestCountFieldId] as number | undefined) ?? 0

    const activeItems = items.filter(i => i.isBase || selected.includes(i.id))
    const perPersonCents = activeItems.reduce((sum, i) => sum + i.priceCents, 0)
    const totalCents = perPersonCents * guestCount

    return (
        <div className={className}>
            {activeItems.map(item => (
                <CalcRow
                    key={item.id}
                    label={item.name}
                    value={`${fmt(item.priceCents)}/person`}
                />
            ))}
            {guestCount > 0
                ? <CalcRow
                    isTotal
                    label="Estimated total"
                    value={`${fmt(perPersonCents)}/person × ${guestCount} = ${fmt(totalCents)}`}
                />
                : <CalcRow
                    isTotal
                    label="Per person"
                    value={`${fmt(perPersonCents)}/person`}
                />
            }
        </div>
    )
}