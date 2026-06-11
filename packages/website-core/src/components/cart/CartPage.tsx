// packages/website-core/src/components/cart/CartPage.tsx

"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "iconoir-react";
import type {
	FranchiseCateringConfig,
	FranchiseDeliveryConfig,
	MenuItem,
	OrderItem,
} from "@zorgo/universal/interfaces";
import { CartStore, LocationStore, MenuStore } from "@zorgo/universal/store";
import {
	cateringCategoryIdSet,
	getCateringCheckoutEligibility,
	isCateringFulfillmentComplete,
	isCateringOrderLine,
} from "@zorgo/universal/utils/cateringCartUtils";
import { calculateDisplayTotalBeforeTip } from "@zorgo/universal/utils/priceUtils";
import type { DeliveryFeeBreakdown } from "@zorgo/universal/utils/deliveryUtils";
import { supabase } from "@zorgo/universal/utils/supabase";
import { useCart } from "../../hooks/useCart";
import { useMenu } from "../../hooks/useMenu";
import { useLocation } from "../../hooks/useLocation";
import { usePromotions } from "../../hooks/usePromotions";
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
import { CateringCartFulfillmentSection } from "../catering/CateringCartFulfillmentSection";
import Tips from "../tips/Tips";
import { CartItemCard } from "./CartItemCard";
import {
	CheckoutCustomerEmailField,
	CheckoutCustomerNameFields,
	CheckoutCustomerPhoneField,
	computeCheckoutContactValidation,
	formatCheckoutPhoneDisplay,
	validateCheckoutEmail,
	validateCheckoutPhone,
	type CheckoutContactValidation,
} from "./CheckoutContactFields";
import { LegalCheckboxes } from "./LegalCheckboxes";
import { OrderSummary } from "./OrderSummary";
import { PromoCodeInput } from "./PromoCodeInput";
import { TimeSelector } from "./TimeSelector";

export interface CartPageProps {
	urlResolver?: (menuItem: MenuItem) => string;
	/** Default `light` preserves existing styling for other sites. */
	tone?: CheckoutTone;
	/** Merged over default checkout/cart tokens for the active `tone`. */
	toneStyleOverrides?: Partial<CheckoutToneStyles>;
	/** Enables Places autocomplete on catering delivery checkout (e.g. `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`). */
	googleMapsApiKey?: string;
}

function CartPageInner({ urlResolver, googleMapsApiKey }: CartPageProps = {}) {
	const t = useCheckoutToneStyles();
	const isDark = useCheckoutToneIsDark();
	const router = useRouter();
	const { items, total: cartTotal, tip, customer, setCustomer } = useCart();
	const workingOrder = CartStore((state) => state.workingOrder);
	const { items: menuItems } = useMenu();
	const menuItemsAll = MenuStore((state) => state.items);
	const categories = MenuStore((state) => state.categories);
	const franchiseId = LocationStore((state) => state.franchiseId);
	const { selectedLocation, locations, isOpen } = useLocation();
	const { appliedPromo, discountAmount: discountAmountCents } = usePromotions();
	const { navigateToCustomization } = useItemCustomization({ urlResolver });

	const [isTosAgreed, setIsTosAgreed] = useState(false);
	const [formValidation, setFormValidation] = useState<CheckoutContactValidation>({
		isValid: false,
		errors: [],
	});

	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [phone, setPhone] = useState("");
	const [fieldErrors, setFieldErrors] = useState({
		firstName: false,
		lastName: false,
		email: false,
		phone: false,
	});

	const [cateringConfig, setCateringConfig] = useState<FranchiseCateringConfig | null>(null);
	const [deliveryConfig, setDeliveryConfig] = useState<FranchiseDeliveryConfig | null>(null);
	const [deliveryFeeCents, setDeliveryFeeCents] = useState(0);
	const [deliverySurchargeCents, setDeliverySurchargeCents] = useState(0);

	useEffect(() => {
		if (customer.first_name) setFirstName(customer.first_name);
		if (customer.last_name) setLastName(customer.last_name);
		if (customer.email) setEmail(customer.email);
		if (customer.phone) setPhone(formatCheckoutPhoneDisplay(customer.phone));
	}, []);

	useEffect(() => {
		if (franchiseId == null) {
			setCateringConfig(null);
			setDeliveryConfig(null);
			return;
		}
		let cancelled = false;
		void (async () => {
			const [cRes, dRes] = await Promise.all([
				supabase
					.from("franchise_catering_config")
					.select("minimum_notice_hours, minimum_people_required, minimum_price, does_cater")
					.eq("franchise_id", franchiseId)
					.maybeSingle(),
				supabase
					.from("franchise_delivery_config")
					.select("does_deliver, delivery_fee, max_delivery_radius_miles, dollars_per_mile")
					.eq("franchise_id", franchiseId)
					.maybeSingle(),
			]);
			if (cancelled) return;
			if (cRes.error) {
				console.warn("[CartPage] franchise_catering_config:", cRes.error.message);
				setCateringConfig(null);
			} else {
				setCateringConfig(cRes.data as FranchiseCateringConfig);
			}
			if (dRes.error) {
				console.warn("[CartPage] franchise_delivery_config:", dRes.error.message);
				setDeliveryConfig(null);
			} else {
				setDeliveryConfig(dRes.data as FranchiseDeliveryConfig);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [franchiseId]);

	const allowsDelivery = deliveryConfig?.does_deliver !== false;

	const eligibility = useMemo(
		() =>
			getCateringCheckoutEligibility({
				items,
				menuItems: menuItemsAll,
				categories,
				minimumPeople: cateringConfig?.minimum_people_required,
				minimumPriceCents: cateringConfig?.minimum_price,
			}),
		[items, menuItemsAll, categories, cateringConfig],
	);

	const cateringMinimumsOk =
		!eligibility.hasCateringInCart || (eligibility.peopleOk && eligibility.priceOk);

	const cateringConstraintsVisible =
		items.length > 0 &&
		eligibility.hasCateringInCart &&
		(!eligibility.peopleOk || !eligibility.priceOk);

	const franchiseLocationIds = useMemo(
		() => locations.map((l) => l.location_id),
		[locations],
	);

	const cateringFulfillmentOk = useMemo(() => {
		if (!eligibility.hasCateringInCart) return true;
		return isCateringFulfillmentComplete(
			workingOrder,
			franchiseLocationIds,
			cateringConfig?.minimum_notice_hours,
		);
	}, [
		eligibility.hasCateringInCart,
		workingOrder,
		franchiseLocationIds,
		cateringConfig?.minimum_notice_hours,
	]);

	const cateringLineSignature = useMemo(() => {
		const catIds = cateringCategoryIdSet(categories);
		return items
			.filter((i) => isCateringOrderLine(i, catIds, menuItemsAll))
			.map((i) => `${i.item_id}:${i.quantity}`)
			.join("|");
	}, [items, categories, menuItemsAll]);

	const contactValidation = useMemo(
		() => computeCheckoutContactValidation({ firstName, lastName, email, phone }),
		[firstName, lastName, email, phone],
	);

	useEffect(() => {
		setFormValidation(contactValidation);
	}, [contactValidation]);

	const location = selectedLocation;
	const closed = !location || !isOpen;

	const handleDeliveryFeeChange = useCallback((breakdown: DeliveryFeeBreakdown) => {
		setDeliveryFeeCents(breakdown.totalFeeCents);
		setDeliverySurchargeCents(breakdown.surchargeFeeCents);
		CartStore.getState().setDeliveryFee(breakdown.totalFeeCents);
	}, []);

	const {
		subtotalDollars,
		discountDollars,
		taxAndFeesDollars,
		tipDollars,
		deliveryFeeDollars,
		deliverySurchargeDollars,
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
		const totalCents = Math.round(preTipTotalCents + deliveryFeeCents + tipCents);
		return {
			subtotalDollars: subtotalCents / 100,
			discountDollars: discountCents / 100,
			taxAndFeesDollars: taxAndFeesCents / 100,
			tipDollars: tipCents / 100,
			deliveryFeeDollars: deliveryFeeCents > 0 ? deliveryFeeCents / 100 : 0,
			deliverySurchargeDollars: deliverySurchargeCents > 0 ? deliverySurchargeCents / 100 : 0,
			totalDollars: totalCents / 100,
		};
	}, [cartTotal, discountAmountCents, tip, deliveryFeeCents, deliverySurchargeCents]);

	const updateCustomer = useCallback(
		(updates: Partial<typeof customer>) => {
			setCustomer({ ...customer, ...updates });
		},
		[customer, setCustomer],
	);

	const handleEditItem = useCallback(
		(orderItem: OrderItem, cartIndex: number) => {
			let menuItem = menuItems.find((m: MenuItem) =>
				m.variants.some((v) => v.item_id === orderItem.item_id),
			);
			if (!menuItem) {
				menuItem = MenuStore.getState().items.find((m: MenuItem) =>
					m.variants.some((v) => v.item_id === orderItem.item_id),
				);
			}
			if (!menuItem) return;
			navigateToCustomization(menuItem, orderItem, cartIndex);
		},
		[menuItems, navigateToCustomization],
	);

	const inputClass = (hasError: boolean) => (hasError ? t.inputError : t.inputOk);

	const canCheckout =
		!closed &&
		cateringMinimumsOk &&
		(!eligibility.hasCateringInCart || cateringFulfillmentOk) &&
		formValidation.isValid &&
		isTosAgreed &&
		items.length > 0;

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
						deliveryFeeDollars={deliveryFeeDollars}
						deliverySurchargeDollars={deliverySurchargeDollars}
						totalDollars={totalDollars}
						appliedPromo={appliedPromo}
						discountAmountCents={discountAmountCents}
					/>
				</div>

				{cateringConstraintsVisible ? (
					<div className={t.checkoutInner}>
						<div className={t.formErrors} role="alert">
							{eligibility.peopleMessage ? (
								<div key="people">• {eligibility.peopleMessage}</div>
							) : null}
							{eligibility.priceMessage ? (
								<div key="price">• {eligibility.priceMessage}</div>
							) : null}
						</div>
					</div>
				) : null}

				{items.length > 0 ? (
					<>
						<div className={t.checkoutInner}>
							<h3 className={t.contactH3}>Contact & pickup</h3>
							<div className="space-y-4">
								<div className={t.customerSectionTitle}>Customer Information</div>
								<CheckoutCustomerNameFields
									firstName={firstName}
									lastName={lastName}
									onFirstNameChange={(v) => {
										setFirstName(v);
										updateCustomer({ first_name: v });
										if (fieldErrors.firstName)
											setFieldErrors((p) => ({ ...p, firstName: false }));
									}}
									onLastNameChange={(v) => {
										setLastName(v);
										updateCustomer({ last_name: v });
										if (fieldErrors.lastName)
											setFieldErrors((p) => ({ ...p, lastName: false }));
									}}
									onFirstNameBlur={() =>
										setFieldErrors((p) => ({
											...p,
											firstName: firstName.trim() === "",
										}))
									}
									onLastNameBlur={() =>
										setFieldErrors((p) => ({
											...p,
											lastName: lastName.trim() === "",
										}))
									}
									firstNameInputClassName={inputClass(fieldErrors.firstName)}
									lastNameInputClassName={inputClass(fieldErrors.lastName)}
								/>
								<CheckoutCustomerEmailField
									email={email}
									onChange={(v) => {
										setEmail(v);
										updateCustomer({ email: v });
										if (fieldErrors.email)
											setFieldErrors((p) => ({ ...p, email: false }));
									}}
									onBlur={() =>
										setFieldErrors((p) => ({
											...p,
											email: !validateCheckoutEmail(email) && email.trim() !== "",
										}))
									}
									inputClassName={inputClass(fieldErrors.email)}
								/>
								<CheckoutCustomerPhoneField
									phone={phone}
									onChange={(e) => {
										const digitsOnly = e.replace(/\D/g, "");
										const formatted = formatCheckoutPhoneDisplay(digitsOnly);
										setPhone(formatted);
										updateCustomer({ phone: digitsOnly });
										if (fieldErrors.phone)
											setFieldErrors((p) => ({ ...p, phone: false }));
									}}
									onBlur={() =>
										setFieldErrors((p) => ({
											...p,
											phone: !validateCheckoutPhone(phone) && phone.trim() !== "",
										}))
									}
									inputClassName={inputClass(fieldErrors.phone)}
								/>
							</div>
						</div>

						<div className={`${t.checkoutInner} space-y-6`}>
							<div className="space-y-4">
								{eligibility.hasCateringInCart ? (
									locations.length > 0 ? (
										<CateringCartFulfillmentSection
											locations={locations}
											googleMapsApiKey={googleMapsApiKey}
											resetSignature={cateringLineSignature}
											minimumNoticeHours={cateringConfig?.minimum_notice_hours}
											allowsDelivery={allowsDelivery}
											deliveryConfig={deliveryConfig}
											storeAddress={selectedLocation?.address}
											onDeliveryFeeChange={handleDeliveryFeeChange}
										/>
									) : null
								) : (
									<TimeSelector />
								)}
								<PromoCodeInput />
								<Tips />
							</div>
							<LegalCheckboxes
								tosChecked={isTosAgreed}
								onTosChange={setIsTosAgreed}
							/>

							{locations.length > 1 && (
								<div>
									<p className={t.locationNotice}>
										By placing an order, you understand and agree that you are
										intentionally placing it at our
										<span className={t.locationAccent}>
											{" " + selectedLocation?.name + " "}
										</span>
										location. Orders placed at the wrong location cannot be
										refunded! If you wish to change the location, please use the
										selector at the top of the page.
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
										className={canCheckout ? t.btnCheckoutOn : t.btnCheckoutOff}>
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
					</>
				) : null}
			</section>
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
	googleMapsApiKey,
}: CartPageProps) {
	const isDark = tone === "dark";
	return (
		<CheckoutToneProvider isDark={isDark} styleOverrides={toneStyleOverrides}>
			<CartPageInner urlResolver={urlResolver} googleMapsApiKey={googleMapsApiKey} />
		</CheckoutToneProvider>
	);
}
