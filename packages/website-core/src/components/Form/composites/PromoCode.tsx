// Form/composites/PromoCode.tsx
"use client"
import React, { useState, useEffect } from "react"
import { useCheckoutToneStyles } from "../../checkout/CheckoutToneContext"
import { usePromotions } from "../../../hooks/usePromotions"

export default function PromoCode({ className }: { className?: string }) {
    const t = useCheckoutToneStyles()
    const {
        promoCode: currentCode,
        applyPromo,
        removePromo,
        appliedPromo,
        discountAmount,
        error,
        loading,
    } = usePromotions()

    const [inputCode, setInputCode] = useState("")

    useEffect(() => { if (currentCode) setInputCode(currentCode) }, [currentCode])

    const handleApply = () => {
        if (inputCode.trim()) applyPromo(inputCode.trim())
    }

    return (
        <div className={`max-w-md w-full ${className ?? ""}`}>
            <div className={t.promoLabel}>Have a promo code?</div>
            {appliedPromo ? (
                <div className={t.promoAppliedBox}>
                    <div className="flex flex-col">
                        <span className={t.promoAppliedTitle}>{appliedPromo.name}</span>
                        <span className={t.promoAppliedSub}>
                            Applied: -${(discountAmount / 100).toFixed(2)}
                        </span>
                    </div>
                    <button
                        type="button"
                        className={t.promoRemoveBtn}
                        onClick={() => { removePromo(); setInputCode("") }}
                    >
                        Remove
                    </button>
                </div>
            ) : (
                <div className="flex gap-2 min-h-[4rem]">
                    <input
                        value={inputCode}
                        placeholder="ENTER PROMO CODE"
                        className={t.promoInput}
                        onChange={(e) => setInputCode(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleApply() } }}
                    />
                    <button
                        type="button"
                        className={t.promoApplyBtn}
                        onClick={handleApply}
                        disabled={loading || !inputCode.trim()}
                    >
                        {loading ? "..." : "Apply"}
                    </button>
                </div>
            )}
            {error && <div className={`${t.paymentErrorLine} mt-1 ml-1`}>{error}</div>}
        </div>
    )
}
