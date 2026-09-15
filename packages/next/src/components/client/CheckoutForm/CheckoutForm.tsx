"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Elements } from "@stripe/react-stripe-js";
import {
	useCart,
	useLocation,
	useModal,
	usePayment,
} from "@zorgo/universal/hooks/hooks";
import { PaymentStore } from "@zorgo/universal/store";
import { cn, money } from "../ItemForm/classes";
import { CheckoutShell } from "./CheckoutShell";
import { DetailsStep } from "./DetailsStep";
import { PaymentStep } from "./PaymentStep";
import { StatusPanel } from "./StatusPanel";
import {
	CHECKOUT_HOLD_COPY,
	mergeCheckoutFormItemClasses,
	type CheckoutFormItemClasses,
	type CheckoutHoldCopy,
} from "./classes";

/**
 * Where the success panel points when a site doesn't supply its own `successAction` —
 * the scaffold's own /order/[orderId] page. Null when the order id/token mint before
 * the redirect failed, so the caller has nothing to link to.
 */
export function resolveOrderViewHref(orderId?: number, orderToken?: string): string | null {
	if (!orderId || !orderToken) return null;
	return `/order/${orderId}?token=${encodeURIComponent(orderToken)}`;
}

/**
 * The stock checkout flow: cart + customer details, then Stripe payment.
 * Every piece here is exported on its own — a site that wants its own layout
 * composes these instead of forking the file.
 *
 * The order + payment intent are created on details submit (not on mount),
 * so the collected customer and any applied promo are baked into the charge.
 */
export function CheckoutForm({
	itemClasses,
	homeHref = "/",
	menuHref = "/menu",
	checkoutHref = "/checkout",
	holdCopy,
	successAction,
	minimumNoticeMinutes,
}: {
	itemClasses?: CheckoutFormItemClasses;
	homeHref?: string;
	menuHref?: string;
	checkoutHref?: string;
	holdCopy?: Partial<CheckoutHoldCopy>;
	/**
	 * Minimum lead time (minutes) before a requested pickup time — a site's
	 * `orderingConfig?.minimum_notice_minutes` from `lib/generated/featureConfig.ts`.
	 * Omitted/null skips the pickup-time field entirely (ASAP ordering, unchanged).
	 */
	minimumNoticeMinutes?: number | null;
	/**
	 * Replaces the default success action — a "View your order" link to the
	 * scaffold's /order/[orderId] page, or "Back home" when the order id/token
	 * mint before the redirect failed.
	 *
	 * Takes that same order id and read token so a site can point somewhere
	 * other than the default order page (a custom-built one, the way zestia's
	 * catering flow does). Both are absent whenever the mint failed, so an
	 * implementation has to render something sensible without them.
	 */
	successAction?: (context: { orderId?: number; orderToken?: string }) => ReactNode;
}) {
	const slots = mergeCheckoutFormItemClasses(itemClasses);
	const {
		clientSecret,
		stripe,
		elementOptions,
		isReady,
		isLoading,
		error,
		getReturnStatus,
	} = usePayment();
	const { isEmpty, resetCart } = useCart();
	const { currentLocation, needsLocationSelection } = useLocation({
		promptLocationSelection: true,
	});
	const { open } = useModal();
	const hold = { ...CHECKOUT_HOLD_COPY, ...holdCopy };

	const [returnStatus, setReturnStatus] = useState<ReturnType<
		typeof getReturnStatus
	> | null>(null);
	useEffect(() => {
		if (window.location.search.includes("redirect_status")) {
			const status = getReturnStatus(window.location.href);
			setReturnStatus(status);
			if (status.succeeded) resetCart();
		}
	}, []);

	const linkAction = (href: string, label: string) => (
		<Link
			href={href}
			className={cn(slots.primaryButton, "block w-full text-center")}
		>
			{label}
		</Link>
	);

	if (returnStatus) {
		// The pattern zestia's catering flow built by hand, generalized so every site
		// gets a working "View your order" link for free.
		const orderViewHref = resolveOrderViewHref(returnStatus.orderId, returnStatus.orderToken);
		const successView =
			successAction?.({
				orderId: returnStatus.orderId,
				orderToken: returnStatus.orderToken,
			}) ?? (orderViewHref ? linkAction(orderViewHref, "View your order") : linkAction(homeHref, "Back home"));

		return (
			<CheckoutShell slots={slots}>
				{returnStatus.succeeded ? (
					// A setup_intent return means the card was saved, not charged —
					// telling a catering customer "payment successful" is a lie.
					<StatusPanel
						slots={slots}
						title={returnStatus.isHold ? hold.successTitle : "You're all set"}
						message={
							returnStatus.isHold
								? hold.successMessage(
										returnStatus.amount ? money(returnStatus.amount) : null,
									)
								: "Payment successful. Thank you!"
						}
						action={successView}
					/>
				) : (
					<StatusPanel
						slots={slots}
						title="Payment didn't go through"
						message={returnStatus.error}
						tone="error"
						action={linkAction(checkoutHref, "Try again")}
					/>
				)}
			</CheckoutShell>
		);
	}

	if (isEmpty && !isLoading && !clientSecret) {
		return (
			<CheckoutShell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Your cart is empty"
					message="Add something from the menu to get started."
					action={linkAction(menuHref, "Browse the menu")}
				/>
			</CheckoutShell>
		);
	}

	if (error) {
		return (
			<CheckoutShell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Something went wrong"
					message={error}
					tone="error"
					action={linkAction(menuHref, "Back to menu")}
				/>
			</CheckoutShell>
		);
	}

	// The order + Stripe PaymentIntent already exist server-side, but Stripe.js itself
	// never loaded client-side (flaky network, blocked script). Falling through to
	// DetailsStep here — silently, with no explanation — is what let customers rack up
	// a fresh abandoned PaymentIntent on every "Continue to payment" retry.
	if (clientSecret && !stripe) {
		return (
			<CheckoutShell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Payment form couldn't load"
					message="Your order is ready — we just couldn't load the secure payment form. Please retry."
					tone="error"
					action={
						<button
							type="button"
							onClick={() => void PaymentStore.getState().start()}
							className={cn(slots.primaryButton, "w-full")}
						>
							Retry
						</button>
					}
				/>
			</CheckoutShell>
		);
	}

	if (needsLocationSelection) {
		return (
			<CheckoutShell slots={slots}>
				<StatusPanel
					slots={slots}
					title="Choose a location"
					message="Please choose a location to continue checkout."
					action={
						<button
							type="button"
							onClick={() => open("FIND_LOCATION_MODAL")}
							className={cn(slots.primaryButton, "w-full")}
						>
							Select a location
						</button>
					}
				/>
			</CheckoutShell>
		);
	}

	if (isReady && elementOptions) {
		return (
			<CheckoutShell slots={slots}>
				<Elements
					key={currentLocation?.stripe_account_id}
					stripe={stripe!}
					options={elementOptions}
				>
					<PaymentStep slots={slots} checkoutHref={checkoutHref} />
				</Elements>
			</CheckoutShell>
		);
	}

	return (
		<CheckoutShell slots={slots}>
			<DetailsStep slots={slots} minimumNoticeMinutes={minimumNoticeMinutes} />
		</CheckoutShell>
	);
}
