// Form/components/CartOrderSummary.tsx
"use client"
import React, { useMemo } from "react"
import { useCheckoutToneStyles } from "../../checkout/CheckoutToneContext"
import { CartStore } from "@zorgo/universal/store"
import { calculateCharges } from "@zorgo/universal/utils/priceUtils"

export default function CartOrderSummary({ className }: { className?: string }) {
    const t = useCheckoutToneStyles()
    const workingOrder = CartStore((s) => s.workingOrder)
    const selectedPromotion = CartStore((s) => s.selectedPromotion)
    const tipCents = CartStore((s) => s.selectedTip ?? 0)

    const { subtotalDollars, discountDollars, taxAndFeesDollars, tipDollars, totalDollars } =
        useMemo(() => {
            const { subtotal, discount, tax, service_fee, total } = calculateCharges(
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

    return (
        <div className={`space-y-1 ${className ?? ""}`}>
            <h3 className={t.orderSummaryH3}>Order summary</h3>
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
