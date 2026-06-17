// Form/components/CartOrderSummary.tsx
"use client"
import React, { useMemo } from "react"
import { InfoCircle } from "iconoir-react"
import { useCheckoutToneStyles } from "../../checkout/CheckoutToneContext"
import { CartStore } from "@zorgo/universal/store"
import { calculateCharges, calculateItemPrice } from "@zorgo/universal/utils/priceUtils"
import type { OrderItem } from "@zorgo/universal/interfaces"

export interface CartOrderSummaryProps {
    className?: string
    /** Renders an itemized item list above the totals rows. Catering items appear first. */
    showItems?: boolean
    /** Tooltip text shown on the ⓘ icon next to "Taxes and Fees". */
    feeNote?: string
    /** Skips rendering the "Order summary" h3 heading. */
    hideHeading?: boolean
}

function ItemRow({ item }: { item: OrderItem }) {
    const totalCents = calculateItemPrice(item)
    const isCateringPerPerson = item.per_person === true
    const isCateringAddon = item.per_person === false

    if (isCateringAddon && totalCents === 0) return null

    const sublabel = isCateringPerPerson
        ? `${item.quantity} guests × $${(item.price / 100).toFixed(2)}/person`
        : isCateringAddon
            ? "Add-on"
            : item.quantity > 1
                ? `×${item.quantity}`
                : undefined

    const selectionLines = item.selections
        ?.map((rs) => {
            const names = rs.selections.map((s) => s.name).join(", ")
            return rs.group_name ? `${rs.group_name}: ${names}` : names
        })
        .filter(Boolean) ?? []

    return (
        <div className="py-2 border-b border-slate-100 last:border-b-0">
            <div className="flex justify-between items-start gap-2">
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800">{item.name}</p>
                    {sublabel && <p className="text-xs text-slate-400 mt-1">{sublabel}</p>}
                </div>
                <span className="text-sm font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                    ${(totalCents / 100).toFixed(2)}
                </span>
            </div>
            {selectionLines.length > 0 && (
                <p className="text-xs text-slate-400 pl-2 border-l-2 border-slate-200 mt-2 leading-relaxed">
                    {selectionLines.join(" · ")}
                </p>
            )}
        </div>
    )
}

export default function CartOrderSummary({ className, showItems, feeNote, hideHeading }: CartOrderSummaryProps) {
    const t = useCheckoutToneStyles()
    const workingOrder = CartStore((s) => s.workingOrder)
    const selectedPromotion = CartStore((s) => s.selectedPromotion)
    const tipCents = CartStore((s) => s.selectedTip ?? 0)

    const { subtotalDollars, discountDollars, taxAndFeesDollars, tipDollars, totalDollars } =
        useMemo(() => {
            const { subtotal, discount = 0, tax, service_fee = 0, total } = calculateCharges(
                workingOrder,
                selectedPromotion ?? undefined,
            )
            return {
                subtotalDollars: subtotal / 100,
                discountDollars: discount / 100,
                taxAndFeesDollars: (tax + service_fee) / 100,
                tipDollars: tipCents / 100,
                totalDollars: (total + tipCents) / 100,
            }
        }, [workingOrder, selectedPromotion, tipCents])

    const activeItems = workingOrder.items.filter((item) => item.status !== "removed")
    const cateringItems = activeItems.filter((item) => item.per_person !== null && item.per_person !== undefined)
    const regularItems = activeItems.filter((item) => item.per_person === null || item.per_person === undefined)

    return (
        <div className={`space-y-1 ${className ?? ""}`}>
            {!hideHeading && <h3 className={t.orderSummaryH3}>Order summary</h3>}

            {showItems && activeItems.length > 0 && (
                <div className="mb-3">
                    {cateringItems.map((item, i) => (
                        <ItemRow key={`catering-${i}`} item={item} />
                    ))}
                    {regularItems.map((item, i) => (
                        <ItemRow key={`regular-${i}`} item={item} />
                    ))}
                    <div className="border-t border-slate-200 mt-2 pt-1" />
                </div>
            )}

            <div className={t.orderRow}>
                <span>Subtotal:</span>
                <span>${subtotalDollars.toFixed(2)}</span>
            </div>

            {selectedPromotion && discountDollars > 0 && (
                <div className={t.orderDiscountRow}>
                    <span>
                        Discount (
                        {selectedPromotion.promo_code ? selectedPromotion.promo_code : selectedPromotion.name}
                        ):
                    </span>
                    <span>-${discountDollars.toFixed(2)}</span>
                </div>
            )}

            {!selectedPromotion && discountDollars > 0 && (
                <div className={t.orderDiscountRow}>
                    <span>Discount:</span>
                    <span>-${discountDollars.toFixed(2)}</span>
                </div>
            )}

            {selectedPromotion && discountDollars === 0 && (
                <div className={t.orderAmberNote}>
                    <span>Promotion &quot;{selectedPromotion.name}&quot; applied (no discount)</span>
                </div>
            )}

            <div className={`${t.orderRow} mt-2`}>
                <span className="flex items-center gap-1">
                    Taxes and Fees:
                    {feeNote && (
                        <span className="relative group inline-flex items-center">
                            <InfoCircle className="w-4 h-4 text-slate-400 cursor-default" strokeWidth={1.5} />
                            <span className="pointer-events-none absolute bottom-full left-0 mb-2 w-max max-w-48 rounded-md bg-slate-800 px-2 py-2 text-xs text-white opacity-0 group-hover:opacity-100 transition-opacity z-10">
                                {feeNote}
                            </span>
                        </span>
                    )}
                </span>
                <span>${taxAndFeesDollars.toFixed(2)}</span>
            </div>

            {tipDollars > 0 && (
                <div className={`${t.orderRow} mt-2`}>
                    <span>Tip:</span>
                    <span>${tipDollars.toFixed(2)}</span>
                </div>
            )}

            <div className={t.orderTotalRow}>
                <span>Total:</span>
                <span>${totalDollars.toFixed(2)}</span>
            </div>
        </div>
    )
}
