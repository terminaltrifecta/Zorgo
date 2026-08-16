"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Elements } from "@stripe/react-stripe-js";
import {
	useCart,
	useLocation,
	useModal,
	usePayment,
} from "@zorgo/universal/hooks/hooks";
import { cn } from "../ItemForm/classes";
import { CheckoutShell } from "./CheckoutShell";
import { DetailsStep } from "./DetailsStep";
import { PaymentStep } from "./PaymentStep";
import { StatusPanel } from "./StatusPanel";
import {
	mergeCheckoutFormItemClasses,
	type CheckoutFormItemClasses,
} from "./classes";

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
}: {
	itemClasses?: CheckoutFormItemClasses;
	homeHref?: string;
	menuHref?: string;
	checkoutHref?: string;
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
		return (
			<CheckoutShell slots={slots}>
				{returnStatus.succeeded ? (
					<StatusPanel
						slots={slots}
						title="You're all set"
						message="Payment successful. Thank you!"
						action={linkAction(homeHref, "Back home")}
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
			<DetailsStep slots={slots} />
		</CheckoutShell>
	);
}
