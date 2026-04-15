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
import { isLocationClosed } from "../../utils/menuUtils";
import {
	CheckoutToneProvider,
	useCheckoutToneIsDark,
	useCheckoutToneStyles,
} from "../checkout/CheckoutToneContext";
import type {
	CheckoutTone,
	CheckoutToneStyles,
} from "../checkout/checkoutToneStyles";
import type { MenuItem, OrderItem } from "@zorgo/universal/interfaces";
import Tips from "../tips/Tips";
import { CartItemCard } from "./CartItemCard";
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
	/** Default `light` preserves existing styling for other sites. */
	tone?: CheckoutTone;
	/** Merged over default checkout/cart tokens for the active `tone`. */
	toneStyleOverrides?: Partial<CheckoutToneStyles>;
}

function CartPageInner({
	urlResolver,
}: CartPageProps = {}) {
	const t = useCheckoutToneStyles();
	const isDark = useCheckoutToneIsDark();
	const router = useRouter();
	const { items, total: cartTotal, getOrder, tip } = useCart();
	const { items: menuItems } = useMenu();
	const { selectedLocation, locations } = useLocation();
	const {
		appliedPromo,
		discountAmount: discountAmountCents,
	} = usePromotions();
	const { navigateToCustomization } = useItemCustomization({ urlResolver });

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

	const main = (
		<div className={t.page}>
			<header className="space-y-1">
				<h1 className={t.headerH1}>Shopping Cart</h1>
				<p className={t.headerP}>
					{items.length === 0
						? "Your cart is ready for delicious picks."
						: `${items.length} ${items.length === 1 ? "item" : "items"} in your order`}
				</p>
			</header>

			{items.length === 0 ? (
				<div className={t.emptyWrap}>
					<p className={t.emptyP}>Your cart is empty.</p>
					<Link href="/menu" className={t.emptyLink}>
						Browse the menu
					</Link>
				</div>
			) : (
				<section className="space-y-3" aria-labelledby="cart-items-heading">
					<h2 id="cart-items-heading" className={t.cartSectionTitle}>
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
					<Link href="/menu" className={t.cartAddMoreLink}>
						<Plus width={16} height={16} strokeWidth={2.5} />
						Add more items
					</Link>
				</section>
			)}

			<section className={t.checkoutPanel} aria-labelledby="checkout-heading">
				<h2 id="checkout-heading" className="sr-only">
					Checkout
				</h2>

				<div className={`${t.checkoutInner} space-y-6`}>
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

				<div className={t.checkoutInner}>
					<h3 className={t.contactH3}>Contact & pickup</h3>
					<CustomerForm onValidationChange={handleValidationChange} />
				</div>

				<div className={`${t.checkoutInner} space-y-6`}>
					<div className="space-y-4">
						<TimeSelector />
						<PromoCodeInput />
						<Tips />
					</div>
					<LegalCheckboxes tosChecked={isTosAgreed} onTosChange={setIsTosAgreed} />

					{locations.length > 1 && (
						<div>
							<p className={t.locationNotice}>
								By placing an order, you understand and agree that you are intentionally placing it at our
								<span className={t.locationAccent}>
									{" " + selectedLocation?.name + " "}
								</span>
								location.
								Orders placed at the wrong location cannot be refunded!
								If you wish to change the location, please use the selector at the top of the page.
							</p>
						</div>
					)}

					{closed ? (
						<button type="button" disabled className={t.btnDisabled}>
							Not accepting orders
						</button>
					) : (
						<>
							<button
								type="button"
								disabled={!canCheckout}
								onClick={handleCheckout}
								className={canCheckout ? t.btnCheckoutOn : t.btnCheckoutOff}
							>
								Checkout
							</button>
							{!formValidation.isValid && formValidation.errors.length > 0 && (
								<div className={t.formErrors}>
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

	if (isDark) {
		return (
			<div className="min-h-screen w-full bg-[#1d1d1e]">{main}</div>
		);
	}

	return main;
}

export function CartPage({
	tone = "light",
	urlResolver,
	toneStyleOverrides,
}: CartPageProps) {
	const isDark = tone === "dark";
	return (
		<CheckoutToneProvider isDark={isDark} styleOverrides={toneStyleOverrides}>
			<CartPageInner urlResolver={urlResolver} />
		</CheckoutToneProvider>
	);
}
