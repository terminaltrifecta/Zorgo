"use client";

import React, { useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "iconoir-react";
import { useCart } from "../../hooks/useCart";
import { useMenu } from "../../hooks/useMenu";
import { useLocation } from "../../hooks/useLocation";
import { usePayment } from "@zorgo/universal/hooks/hooks";
import { useItemCustomization } from "../../hooks/useItemCustomization";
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
import { TimeSelector } from "./TimeSelector";
import {
	DynamicFormShell,
	NameFields,
	PhoneField,
	EmailField,
	CheckboxField,
	CartOrderSummary,
	PromoCode,
	CartSubmitButton,
	DisclaimerText,
} from "../Form";

export interface CartPageProps {
	urlResolver?: (menuItem: MenuItem) => string;
	/** Default `light` preserves existing styling for other sites. */
	tone?: CheckoutTone;
	/** Merged over default checkout/cart tokens for the active `tone`. */
	toneStyleOverrides?: Partial<CheckoutToneStyles>;
}

function CartPageInner({ urlResolver }: CartPageProps = {}) {
	const t = useCheckoutToneStyles();
	const isDark = useCheckoutToneIsDark();
	const router = useRouter();
	const { items, getOrder, setCustomer, setLocationId } = useCart();
	const { items: menuItems } = useMenu();
	const { selectedLocation, locations } = useLocation();
	const { navigateToCustomization } = useItemCustomization({ urlResolver });
	const { startCheckout } = usePayment();

	const customer = getOrder().customer;

	const handleCheckout = useCallback(
		async (values: Record<string, unknown>) => {
			// Gate: workingOrder.location_id is only ever set once at CartStore init, before
			// LocationStore finishes loading, so it can go stale/missing (0). Resync from the
			// selected location here — the last point before the order is sent — and refuse to
			// proceed without one, rather than letting create-order reject it downstream.
			if (!selectedLocation?.location_id) return;
			setLocationId(selectedLocation.location_id);

			setCustomer({
				first_name: values.firstName as string,
				last_name: values.lastName as string,
				email: values.email as string,
				phone: (values.phone as string).replace(/\D/g, ""),
				allow_marketing: (values.smsConsent as boolean) ?? false,
			});

			// The order and payment intent are created here, on submit, not when /payment
			// mounts — the customer and any applied promo are baked into the charge, and
			// there is no mount effect racing beginCheckout's in-flight latch.
			await startCheckout();
			router.push("/payment");
		},
		[selectedLocation, setLocationId, setCustomer, startCheckout, router],
	);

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

			<DynamicFormShell onSubmit={handleCheckout} className={t.checkoutPanel}>
				<h2 className="sr-only">Checkout</h2>

				<div className={`${t.checkoutInner} space-y-6`}>
					<CartOrderSummary />
				</div>

				<div className={t.checkoutInner}>
					<h3 className={t.contactH3}>Contact & pickup</h3>
					<div className="space-y-4">
						<NameFields
							fieldClassName={t.inputOk}
							fieldLabelClassName="text-sm font-semibold"
							fieldErrorClassName="text-xs text-red-500 mt-0.5"
							firstNameInitialValue={customer.first_name ?? ""}
							lastNameInitialValue={customer.last_name ?? ""}
						/>
						<EmailField
							fieldClassName={t.inputOk}
							fieldLabelClassName="text-sm font-semibold"
							fieldErrorClassName="text-xs text-red-500 mt-0.5"
							initialValue={customer.email ?? ""}
						/>
						<PhoneField
							fieldClassName={t.inputOk}
							fieldLabelClassName="text-sm font-semibold"
							fieldErrorClassName="text-xs text-red-500 mt-0.5"
							initialValue={customer.phone ?? ""}
						/>
					</div>
				</div>

				<div className={`${t.checkoutInner} space-y-6`}>
					<div className="space-y-4">
						<TimeSelector />
						<PromoCode />
						<Tips />
					</div>

					<CheckboxField
						fieldId="tosAgreed"
						required
						initialValue={false}
						checkboxClassName={t.legalCheckbox}
						labelClassName={t.legalLabel}
					>
						<strong>
							I agree to the{" "}
							<a
								href="/terms"
								target="_blank"
								rel="noopener noreferrer"
								className="underline"
							>
								Terms of Service
							</a>{" "}
							and{" "}
							<a
								href="/privacy"
								target="_blank"
								rel="noopener noreferrer"
								className="underline"
							>
								Privacy Policy
							</a>
						</strong>{" "}
						(required to place an order)
					</CheckboxField>

					<CheckboxField
						fieldId="smsConsent"
						required={false}
						initialValue={customer.allow_marketing ?? false}
						checkboxClassName={t.legalCheckbox}
						labelClassName={t.legalLabel}
					>
						<em>(Optional)</em> Check this to receive promotions and special
						offers via text message.{" "}
						<a
							href="/terms#sms-consent"
							target="_blank"
							rel="noopener noreferrer"
							className="underline text-xs"
						>
							View details
						</a>
					</CheckboxField>

					{locations.length > 1 && (
						<DisclaimerText className={t.locationNotice}>
							By placing an order, you understand and agree that you are
							intentionally placing it at our{" "}
							<span className={t.locationAccent}>{selectedLocation?.name}</span>{" "}
							location. Orders placed at the wrong location cannot be refunded!
							If you wish to change the location, please use the selector at the
							top of the page.
						</DisclaimerText>
					)}

					<CartSubmitButton />
				</div>
			</DynamicFormShell>
		</div>
	);

	if (isDark) {
		return <div className="min-h-screen w-full bg-[#1d1d1e]">{main}</div>;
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
