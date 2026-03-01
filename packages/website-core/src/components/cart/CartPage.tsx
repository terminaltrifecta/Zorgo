"use client";

import React, { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useCart } from "../../hooks/useCart";
import { useLocation } from "../../hooks/useLocation";
import { usePromotions } from "../../hooks/usePromotions";
import { isLocationClosed } from "../../utils/menuUtils";
import Tips from "../tips/Tips";
import { CartItemCard } from "./CartItemCard";
import { CustomerForm } from "./CustomerForm";
import type { CustomerFormValidation } from "./CustomerForm";
import { LegalCheckboxes } from "./LegalCheckboxes";
import { OrderSummary } from "./OrderSummary";
import { PromoCodeInput } from "./PromoCodeInput";
import { TimeSelector } from "./TimeSelector";

const TAX_RATE = 0.06;
const SERVICE_FEE_RATE = 0.02;

export function CartPage() {
	const router = useRouter();
	const { items, total: cartTotal, getOrder, tip } = useCart();
	const { selectedLocation } = useLocation();
	const {
		appliedPromo,
		discountAmount: discountAmountCents,
	} = usePromotions();

	const [isTosAgreed, setIsTosAgreed] = useState(false);
	const [formValidation, setFormValidation] = useState<CustomerFormValidation>({
		isValid: false,
		errors: [],
	});

	const handleValidationChange = useCallback((result: CustomerFormValidation) => {
		setFormValidation(result);
	}, []);

	const location = selectedLocation;
	const closed =
	location
		? isLocationClosed(new Date(), location)
		: true;

	const {
		subtotalDollars,
		discountDollars,
		taxAndFeesDollars,
		tipDollars,
		totalDollars,
	} = useMemo(() => {
		const subtotalCents = cartTotal;
		const discountCents = discountAmountCents;
		const websiteMarkupCents = Math.floor(subtotalCents * SERVICE_FEE_RATE);
		const adjustedSubtotalCents = subtotalCents + websiteMarkupCents;
		const taxCents = Math.round(adjustedSubtotalCents * TAX_RATE);
		const tipCents = tip ?? 0;
		const totalCents = Math.round(
			adjustedSubtotalCents + taxCents + tipCents - discountCents
		);
		return {
			subtotalDollars: subtotalCents / 100,
			discountDollars: discountCents / 100,
			taxAndFeesDollars: (taxCents + websiteMarkupCents) / 100,
			tipDollars: tipCents / 100,
			totalDollars: totalCents / 100,
		};
	}, [cartTotal, discountAmountCents, tip]);

	const canCheckout =
		!closed && formValidation.isValid && isTosAgreed && items.length > 0;

	const handleCheckout = () => {
		if (!canCheckout) return;
		router.push("/payment");
	};

	return (
		<div className="p-4 bg-none max-w-4xl mx-auto">
			<h1 className="text-3xl font-bold text-slate-900">Shopping Cart</h1>
			<p className="text-xl font-light text-slate-600">
				Total Items: {items.length}
			</p>

			{items.length === 0 ? (
				<p className="mt-4 text-slate-600">The cart is empty.</p>
			) : (
				<div className="mt-4">
					{items.map((item, i) => (
						<CartItemCard key={`${item.item_id}-${i}`} item={item} index={i} />
					))}
				</div>
			)}

			<div className="mt-6 border border-slate-200 rounded-xl p-4 space-y-6">
				<OrderSummary
					subtotalDollars={subtotalDollars}
					discountDollars={discountDollars}
					taxAndFeesDollars={taxAndFeesDollars}
					tipDollars={tipDollars}
					totalDollars={totalDollars}
					appliedPromo={appliedPromo}
					discountAmountCents={discountAmountCents}
				/>

				<CustomerForm onValidationChange={handleValidationChange} />

				<div className="flex flex-col gap-4">
					<TimeSelector />
					<PromoCodeInput />
					<Tips />
					<LegalCheckboxes tosChecked={isTosAgreed} onTosChange={setIsTosAgreed} />

					{closed ? (
						<button
							type="button"
							disabled
							className="h-14 w-full rounded-xl bg-slate-300 text-slate-500 font-semibold cursor-not-allowed"
						>
							Not accepting orders
						</button>
					) : (
						<>
							<button
								type="button"
								disabled={!canCheckout}
								onClick={handleCheckout}
								className={`h-14 w-full rounded-xl font-semibold transition-colors ${
									canCheckout
										? "bg-red-600 text-white hover:bg-red-700"
										: "bg-slate-200 text-slate-500 cursor-not-allowed"
								}`}
							>
								Checkout
							</button>
							{!formValidation.isValid && formValidation.errors.length > 0 && (
								<div className="text-red-500 text-sm space-y-1 px-2">
									{formValidation.errors.map((err, i) => (
										<div key={i}>• {err}</div>
									))}
								</div>
							)}
						</>
					)}
				</div>
			</div>
		</div>
	);
}
