"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "iconoir-react";
import { useCart } from "../../hooks/useCart";
import { useMenu } from "../../hooks/useMenu";
import { useLocation } from "../../hooks/useLocation";
import { usePromotions } from "../../hooks/usePromotions";
import { useItemCustomization } from "../../hooks/useItemCustomization";
import { useRecommendations } from "../../hooks/useRecommendations";
import { isLocationClosed } from "../../utils/menuUtils";
import type { MenuItem, OrderItem } from "@zorgo/universal/interfaces";
import Tips from "../tips/Tips";
import { CartItemCard } from "./CartItemCard";
import { RecommendationCard } from "../recommendation/RecommendationCard";
import { CustomerForm } from "./CustomerForm";
import type { CustomerFormValidation } from "./CustomerForm";
import { LegalCheckboxes } from "./LegalCheckboxes";
import { OrderSummary } from "./OrderSummary";
import { PromoCodeInput } from "./PromoCodeInput";
import { TimeSelector } from "./TimeSelector";
import {
	calculateDisplayTotalBeforeTip,
} from "@zorgo/universal/utils/priceUtils";

export interface CartPageProps {
	urlResolver?: (menuItem: MenuItem) => string;
}

export function CartPage({
	urlResolver,
}: CartPageProps = {}) {
	const router = useRouter();
	const { items, total: cartTotal, getOrder, tip } = useCart();
	const { items: menuItems } = useMenu();
	const { selectedLocation, locations } = useLocation();
	const {
		appliedPromo,
		discountAmount: discountAmountCents,
	} = usePromotions();
	const { navigateToCustomization } = useItemCustomization({ urlResolver });
	const { recommendations } = useRecommendations();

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
		const preTipTotalCents = calculateDisplayTotalBeforeTip(
			subtotalCents,
			discountCents,
		);
		const taxAndFeesCents = preTipTotalCents - subtotalCents + discountCents;
		const tipCents = tip ?? 0;
		const totalCents = Math.round(preTipTotalCents + tipCents);
		return {
			subtotalDollars: subtotalCents / 100,
			discountDollars: discountCents / 100,
			taxAndFeesDollars: taxAndFeesCents / 100,
			tipDollars: tipCents / 100,
			totalDollars: totalCents / 100,
		};
	}, [cartTotal, discountAmountCents, tip]);

	const handleEditItem = useCallback(
		(orderItem: OrderItem, cartIndex: number) => {
			const menuItem = menuItems.find((m: MenuItem) =>
				m.variants.some((v) => v.item_id === orderItem.item_id),
			);
			if (!menuItem) return;
			navigateToCustomization(menuItem, orderItem, cartIndex);
		},
		[menuItems, navigateToCustomization],
	);

	const canCheckout =
		!closed && formValidation.isValid && isTosAgreed && items.length > 0;

	const handleCheckout = () => {
		if (!canCheckout) return;
		router.push("/payment");
	};

	return (
		<div className="p-4 bg-none max-w-4xl mx-auto space-y-8">
			<header className="space-y-1">
				<h1 className="text-3xl font-bold text-slate-900">Shopping Cart</h1>
				<p className="text-base text-slate-600">
					{items.length === 0
						? "Your cart is ready for delicious picks."
						: `${items.length} ${items.length === 1 ? "item" : "items"} in your order`}
				</p>
			</header>

			{items.length === 0 ? (
				<div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-6 py-10 text-center">
					<p className="text-slate-600 mb-4">Your cart is empty.</p>
					<Link
						href="/menu"
						className="inline-flex font-semibold text-red-600 underline underline-offset-2 hover:text-red-700"
					>
						Browse the menu
					</Link>
				</div>
			) : (
				<section className="space-y-3" aria-labelledby="cart-items-heading">
					<h2
						id="cart-items-heading"
						className="text-sm font-semibold text-slate-900 tracking-tight"
					>
						Your order
					</h2>
					<div className="flex flex-col gap-4">
						{items.map((item, i) => (
							<CartItemCard
								key={`${item.item_id}-${i}`}
								item={item}
								index={i}
								onEdit={handleEditItem}
							/>
						))}
					</div>
					<Link
						href="/menu"
						className="inline-flex items-center gap-1.5 text-sm font-semibold text-red-600 hover:text-red-700 mt-2"
					>
						<Plus width={16} height={16} strokeWidth={2.5} />
						Add more items
					</Link>
				</section>
			)}

			{items.length > 0 && recommendations.length > 0 && (
				<section className="space-y-3" aria-labelledby="recommendations-heading">
					<h2
						id="recommendations-heading"
						className="text-sm font-semibold text-slate-900 tracking-tight"
					>
						You might also like
					</h2>
					<div className="flex overflow-x-auto gap-4 pb-4 snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 hide-scrollbar">
						{recommendations.map((rec, i) => (
							<div key={`${rec.base_item_id}-${i}`} className="w-64 shrink-0 snap-start">
								<RecommendationCard recommendation={rec} />
							</div>
						))}
					</div>
				</section>
			)}

			<section
				className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden divide-y divide-slate-200"
				aria-labelledby="checkout-heading"
			>
				<h2 id="checkout-heading" className="sr-only">
					Checkout
				</h2>

				<div className="p-4 sm:p-5 space-y-6">
					<OrderSummary
						subtotalDollars={subtotalDollars}
						discountDollars={discountDollars}
						taxAndFeesDollars={taxAndFeesDollars}
						tipDollars={tipDollars}
						totalDollars={totalDollars}
						appliedPromo={appliedPromo}
						discountAmountCents={discountAmountCents}
					/>
				</div>

				<div className="p-4 sm:p-5">
					<h3 className="text-sm font-semibold text-slate-900 mb-4">
						Contact & pickup
					</h3>
					<CustomerForm onValidationChange={handleValidationChange} />
				</div>



				<div className="p-4 sm:p-5 space-y-6">
					<div className="space-y-4">
						<TimeSelector />
						<PromoCodeInput />
						<Tips />
					</div>
					<LegalCheckboxes tosChecked={isTosAgreed} onTosChange={setIsTosAgreed} />

					{locations.length > 1 && (
						<div>
							<p>
								By placing an order, you understand and agree that you are intentionally placing it at our
								<span className="font-bold text-red-600">
									{" " + selectedLocation?.name + " "}
								</span>
								location.
								Orders placed at the wrong location cannot be refunded!
								If you wish to change the location, please use the selector at the top of the page.
							</p>
						</div>
					)}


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
								className={`h-14 w-full rounded-xl font-semibold transition-colors ${canCheckout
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
			</section>
		</div>
	);
}
