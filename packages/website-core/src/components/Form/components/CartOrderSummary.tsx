// Form/components/CartOrderSummary.tsx
"use client"
import React, { useMemo, useState } from "react"
import { InfoCircle, NavArrowDown } from "iconoir-react"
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
    /** Extra classes applied to the items scroll container (only when showItems). */
    itemsClassName?: string
    /** Extra classes applied to the totals wrapper div (only when showItems). */
    totalsClassName?: string
}

function ItemRow({ item }: { item: OrderItem }) {
    const [open, setOpen] = useState(false)

    const totalCents = calculateItemPrice(item)
    const isCateringPerPerson = item.per_person === true
    const isCateringAddon = item.per_person === false

    if (isCateringAddon && totalCents === 0) return null

    // Sum selection upcharges to compute the true per-person rate
    const selectionsTotal =
        item.selections?.reduce(
            (ruleSum, rs) => ruleSum + rs.selections.reduce((s, sel) => s + sel.upcharge, 0),
            0,
        ) ?? 0

    const sublabel = isCateringPerPerson
        ? `${item.quantity} guests × $${((item.price + selectionsTotal) / 100).toFixed(2)}/person`
        : isCateringAddon
            ? "Add-on"
            : item.quantity > 1
                ? `×${item.quantity}`
                : undefined

    const hasSelections =
        (item.selections?.some((rs) => rs.selections.length > 0) ?? false)

    return (
        <div className="py-2 border-b border-slate-100 last:border-b-0">
            {/* Row header — clickable on mobile to toggle selections */}
            <div
                className={`flex justify-between items-start gap-2 ${hasSelections ? "cursor-pointer lg:cursor-default" : ""}`}
                onClick={hasSelections ? () => setOpen((o) => !o) : undefined}
            >
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800">{item.name}</p>
                    {sublabel && <p className="text-xs text-slate-400 mt-1">{sublabel}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                        ${(totalCents / 100).toFixed(2)}
                    </span>
                    {hasSelections && (
                        <NavArrowDown
                            className={`w-4 h-4 text-slate-300 transition-transform lg:hidden ${open ? "rotate-180" : ""}`}
                            strokeWidth={2.5}
                        />
                    )}
                </div>
            </div>

            {/* Selections — always visible on lg+, toggle on mobile */}
            {hasSelections && (
                <div className={`mt-2 space-y-2 ${open ? "" : "hidden lg:block"}`}>
                    {item.selections?.map((rs, rsIdx) => (
                        <div key={rsIdx}>
                            {rs.group_name && (
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">
                                    {rs.group_name}
                                </p>
                            )}
                            {rs.selections.map((s, sIdx) => (
                                <div key={sIdx} className="flex justify-between items-baseline gap-2">
                                    <span className="text-xs text-slate-500">{s.name}</span>
                                    {s.upcharge > 0 ? (
                                        <span className="text-xs text-slate-400 font-medium whitespace-nowrap">
                                            +${(s.upcharge / 100).toFixed(2)}
                                            {isCateringPerPerson ? "/person" : ""}
                                        </span>
                                    ) : isCateringPerPerson || isCateringAddon ? (
                                        <span className="text-xs text-slate-300">included</span>
                                    ) : null}
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            )}
        </div>
    )
}

export default function CartOrderSummary({
    className,
    showItems,
    feeNote,
    hideHeading,
    itemsClassName,
    totalsClassName,
}: CartOrderSummaryProps) {
    const t = useCheckoutToneStyles()
    const workingOrder = CartStore((s) => s.workingOrder)
    const selectedPromotion = CartStore((s) => s.selectedPromotion)
    const tipCents = CartStore((s) => s.selectedTip ?? 0)

    const { subtotalDollars, discountDollars, deliveryDollars, taxAndFeesDollars, tipDollars, totalDollars } =
        useMemo(() => {
            const { subtotal, discount = 0, tax, service_fee = 0, delivery_fee = 0, total } = calculateCharges(
                workingOrder,
                selectedPromotion ?? undefined,
            )
            return {
                subtotalDollars: subtotal / 100,
                discountDollars: discount / 100,
                deliveryDollars: delivery_fee / 100,
                taxAndFeesDollars: (tax + service_fee) / 100,
                tipDollars: tipCents / 100,
                totalDollars: (total + tipCents) / 100,
            }
        }, [workingOrder, selectedPromotion, tipCents])

    const activeItems = workingOrder.items.filter((item) => item.status !== "removed")
    const cateringItems = activeItems.filter((item) => item.per_person !== null && item.per_person !== undefined)
    const regularItems = activeItems.filter((item) => item.per_person === null || item.per_person === undefined)

    const totalsContent = (
        <>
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

            {deliveryDollars > 0 && (
                <div className={`${t.orderRow} mt-2`}>
                    <span>Delivery:</span>
                    <span>${deliveryDollars.toFixed(2)}</span>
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
        </>
    )

    // When showItems: flex column so items grow and totals sit at the bottom
    if (showItems) {
        return (
            <div className={`flex flex-col h-full ${className ?? ""}`}>
                {!hideHeading && <h3 className={t.orderSummaryH3}>Order summary</h3>}

                {activeItems.length > 0 && (
                    <div className={`flex-1 overflow-y-auto ${itemsClassName ?? ""}`}>
                        {cateringItems.map((item, i) => (
                            <ItemRow key={`catering-${i}`} item={item} />
                        ))}
                        {regularItems.map((item, i) => (
                            <ItemRow key={`regular-${i}`} item={item} />
                        ))}
                    </div>
                )}

                <div className={`space-y-1 ${totalsClassName ?? ""}`}>
                    {totalsContent}
                </div>
            </div>
        )
    }

    return (
        <div className={`space-y-1 ${className ?? ""}`}>
            {!hideHeading && <h3 className={t.orderSummaryH3}>Order summary</h3>}
            <div className={`space-y-1 ${totalsClassName ?? ""}`}>
                {totalsContent}
            </div>
        </div>
    )
}
