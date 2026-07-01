// Form/composites/CartSubmitButton.tsx
"use client"
import React from "react"
import { z } from "zod"
import { useCheckoutToneStyles } from "../../checkout/CheckoutToneContext"
import useFormValidity from "../hooks/useFormValidity"
import useFormStatus from "../hooks/useFormStatus"
import { useCart } from "../../../hooks/useCart"
import { useLocation } from "../../../hooks/useLocation"

const CartSubmitButtonSchema = z.object({
    label: z.string().default("Checkout"),
    loadingLabel: z.string().default("Processing..."),
    closedLabel: z.string().default("Not accepting orders"),
})

type CartSubmitButtonInput = Partial<z.infer<typeof CartSubmitButtonSchema>>

export default function CartSubmitButton(raw: CartSubmitButtonInput = {}) {
    const { label, loadingLabel, closedLabel } = CartSubmitButtonSchema.parse(raw)
    const t = useCheckoutToneStyles()
    const isFormValid = useFormValidity()
    const { isSubmitting } = useFormStatus()
    const { items } = useCart()
    const { getIsCurrentLocationOpen, selectedLocation } = useLocation()

    if (!getIsCurrentLocationOpen()) {
        return (
            <button type="button" disabled className={t.btnDisabled}>
                {closedLabel}
            </button>
        )
    }

    const isDisabled = !isFormValid || isSubmitting || items.length === 0 || !selectedLocation

    return (
        <button
            type="submit"
            disabled={isDisabled}
            className={isDisabled ? t.btnCheckoutOff : t.btnCheckoutOn}
        >
            {isSubmitting ? loadingLabel : label}
        </button>
    )
}
