// Form/components/PerPersonSummary.tsx
import useFormValues from "../hooks/useFormValues"
import useField from "../hooks/useField"
import { bulkPrice } from "@zorgo/universal/utils"
import React from "react"

interface SummaryItem {
    id: string
    name: string
    priceCents: number
    isBase?: boolean
}

interface RuleGroupPricing {
    ruleId: number
    options: { value: string; label: string; upcharge: number }[]
}

interface BulkDiscount {
    maximum_percent_off?: number | null
    full_discount_at?: number | null
    midpoint?: number | null
    is_active?: boolean | null
}

interface PerPersonSummaryProps {
    items: SummaryItem[]
    ruleGroups?: RuleGroupPricing[]
    guestCountFieldId?: string
    selectionsFieldId?: string
    className?: string
    bulkDiscount?: BulkDiscount
}

function selectedRuleItems(
    values: Record<string, unknown>,
    ruleGroups: RuleGroupPricing[],
): SummaryItem[] {
    return ruleGroups.flatMap(group => {
        const selected = (values[`rule_${group.ruleId}`] as string[] | undefined) ?? []
        return group.options
            .filter(opt => selected.includes(opt.value) && opt.upcharge > 0)
            .map(opt => ({
                id: `rule_${group.ruleId}_${opt.value}`,
                name: opt.label,
                priceCents: opt.upcharge,
            }))
    })
}

type CalcRowProps = { label: string; value: string; isTotal?: boolean; isDiscount?: boolean }

function CalcRow({ label, value, isTotal, isDiscount }: CalcRowProps) {
    if (isTotal) {
        return (
            <div className="flex items-center justify-between pt-3 mt-1 border-t-2 border-zestia-red-500">
                <span className="font-extrabold text-end text-zestia-red-500 text-xl">{value}</span>
            </div>
        )
    }
    if (isDiscount) {
        return (
            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-xs text-emerald-600 font-medium">{label}</span>
                <span className="text-xs font-semibold text-emerald-600">{value}</span>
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
    ruleGroups = [],
    guestCountFieldId = "guestCount",
    selectionsFieldId = "cateringItemOptions",
    className,
    bulkDiscount,
}: PerPersonSummaryProps) {
    const values = useFormValues()
    const selected = (values[selectionsFieldId] as string[] | undefined) ?? []
    const { value: rawGuestCount } = useField<string>(guestCountFieldId)
    const guestCount = Number(rawGuestCount) || 0

    const activeItems = [
        ...items.filter(i => i.isBase || selected.includes(i.id)),
        ...selectedRuleItems(values, ruleGroups),
    ]
    const basePerPersonCents = activeItems.reduce((sum, i) => sum + i.priceCents, 0)

    const perPersonCents =
        bulkDiscount?.is_active &&
            guestCount > 0 &&
            bulkDiscount.maximum_percent_off != null &&
            bulkDiscount.full_discount_at != null
            ? Math.round(bulkPrice(
                basePerPersonCents,
                guestCount,
                bulkDiscount.maximum_percent_off,
                bulkDiscount.full_discount_at,
            ))
            : basePerPersonCents

    const totalCents = perPersonCents * guestCount

    const discountPct =
        basePerPersonCents > 0 && perPersonCents < basePerPersonCents
            ? (((basePerPersonCents - perPersonCents) / basePerPersonCents) * 100).toFixed(1)
            : null

    return (
        <div className={className}>
            {activeItems.map(item => (
                <CalcRow
                    key={item.id}
                    label={item.name}
                    value={`${fmt(item.priceCents)}/person`}
                />
            ))}

            {discountPct && (
                <CalcRow
                    isDiscount
                    label={`Bulk discount (${discountPct}% off)`}
                    value={`-${fmt(basePerPersonCents - perPersonCents)}/person`}
                />
            )}

            <CalcRow
                isTotal
                label="Per-Person Cost"
                value={`${fmt(perPersonCents)}/person`}
            />
        </div>
    )
}
