// Form/components/CartOrderSummary.tsx
"use client"
import React, { useMemo } from "react"
import { useCheckoutToneStyles } from "../../checkout/CheckoutToneContext"
import { useCart } from "../../../hooks/useCart"
import { usePromotions } from "../../../hooks/usePromotions"
import { calculateDisplayTotalBeforeTip } from "@zorgo/universal/utils/priceUtils"

export default function CartOrderSummary({ className }: { className?: string }) {
    const t = useCheckoutToneStyles()
    const { total: cartTotal, tip } = useCart()
    const { appliedPromo, discountAmount: discountAmountCents } = usePromotions()

    const { subtotalDollars, discountDollars, taxAndFeesDollars, tipDollars, totalDollars } =
        useMemo(() => {
            const subtotalCents = cartTotal
            const discountCents = discountAmountCents
            const preTipTotalCents = calculateDisplayTotalBeforeTip(subtotalCents, discountCents)
            const taxAndFeesCents = preTipTotalCents - subtotalCents + discountCents
            const tipCents = tip ?? 0
            const totalCents = Math.round(preTipTotalCents + tipCents)
            return {
                subtotalDollars: subtotalCents / 100,
                discountDollars: discountCents / 100,
                taxAndFeesDollars: taxAndFeesCents / 100,
                tipDollars: tipCents / 100,
                totalDollars: totalCents / 100,
            }
        }, [cartTotal, discountAmountCents, tip])

    return (
        <div className={`space-y-1 ${className ?? ""}`}>
            <h3 className={t.orderSummaryH3}>Order summary</h3>
            <div className={t.orderRow}>
                <span>Subtotal:</span>
                <span>${subtotalDollars.toFixed(2)}</span>
            </div>

            {appliedPromo && discountAmountCents > 0 && (
                <div className={t.orderDiscountRow}>
                    <span>
                        Discount (
                        {appliedPromo.promo_code ? appliedPromo.promo_code : appliedPromo.name}
                        ):
                    </span>
                    <span>-${discountDollars.toFixed(2)}</span>
                </div>
            )}

            {appliedPromo && discountAmountCents === 0 && (
                <div className={t.orderAmberNote}>
                    <span>Promotion &quot;{appliedPromo.name}&quot; applied (no discount)</span>
                </div>
            )}

            <div className={`${t.orderRow} mt-2`}>
                <span>Taxes and Fees:</span>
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
