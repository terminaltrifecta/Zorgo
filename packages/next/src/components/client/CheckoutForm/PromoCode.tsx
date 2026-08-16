"use client";

import { useState } from "react";
import { usePromotions } from "@zorgo/universal/hooks/hooks";
import { cn } from "../ItemForm/classes";
import { CHECKOUT_FORM_SLOTS, type CheckoutFormSlots } from "./classes";

/** Promo code entry; swaps to the applied-promo row once one sticks. */
export function PromoCode({
	placeholder = "Promo code",
	slots = CHECKOUT_FORM_SLOTS,
}: {
	placeholder?: string;
	slots?: CheckoutFormSlots;
}) {
	const { promoCode, appliedPromo, applyPromo, removePromo, error, loading } =
		usePromotions();
	const [draft, setDraft] = useState("");

	if (appliedPromo) {
		return (
			<div className={cn(slots.promoApplied, slots.surface)}>
				<span className={slots.promoAppliedLabel}>
					{appliedPromo.name} applied
				</span>
				{promoCode && (
					<button
						type="button"
						onClick={removePromo}
						className={slots.secondaryButton}
					>
						Remove
					</button>
				)}
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-2 w-full">
			<div className={slots.promoRow}>
				<input
					value={draft}
					onChange={(e) => setDraft(e.target.value)}
					placeholder={placeholder}
					className={slots.promoInput}
				/>
				<button
					type="button"
					disabled={loading || !draft.trim()}
					onClick={() => applyPromo(draft)}
					className={cn(slots.primaryButton, "shrink-0")}
				>
					{loading ? "Applying…" : "Apply"}
				</button>
			</div>
			{error && <p className={slots.promoError}>{error}</p>}
		</div>
	);
}
