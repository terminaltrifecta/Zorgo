"use client";

import React, { Suspense, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import useBrandingStore from "@zorgo/universal/store/BrandingStore";
import { Check, Lock } from "iconoir-react";
import { PaymentStore, CartStore } from "@zorgo/universal/store";

function PaymentProcessedContent() {
	const searchParams = useSearchParams();
	const redirectStatus = searchParams.get("redirect_status");
	const isCatering = searchParams.get("setup_intent") !== null;
	const amount = searchParams.get("amount");

	useEffect(() => {
		if (redirectStatus === "succeeded") {
			PaymentStore.getState().reset();
			CartStore.getState().resetOrder();
		}
	}, [redirectStatus]);

	const branding = useBrandingStore((state) => state.branding);

	const pageStyle = { backgroundColor: branding.background_color, color: branding.background_text };
	const cardStyle = {
		backgroundColor: branding.background_color,
		border: `1px solid ${branding.background_text}18`,
		boxShadow: `0 4px 24px ${branding.background_text}10`,
	};
	const btnStyle = { backgroundColor: branding.primary_color, color: branding.primary_text };
	const amountStyle = { backgroundColor: `${branding.background_text}0d`, border: `1px solid ${branding.background_text}18` };

	if (!redirectStatus) {
		return (
			<div style={pageStyle} className="flex min-h-screen items-center justify-center px-6 py-12">
				<div style={cardStyle} className="w-full max-w-md rounded-2xl px-8 py-12 text-center">
					<div className="mb-4 text-4xl">⚠</div>
					<h1 className="mb-3 text-2xl font-extrabold">Something went wrong</h1>
					<p className="mb-8 text-sm opacity-70">We couldn't confirm your payment status.</p>
					<Link href="/payment" style={btnStyle} className="inline-block rounded-xl px-6 py-3 text-sm font-bold">
						Try again
					</Link>
				</div>
			</div>
		);
	}

	const succeeded = redirectStatus === "succeeded";

	return (
		<div style={pageStyle} className="flex min-h-screen items-center justify-center px-6 py-12">
			<div style={cardStyle} className="w-full max-w-md rounded-2xl px-8 py-12 text-center">
				{succeeded ? (
					<>
						<div className="mb-4 text-2xl justify-center w-full flex ">
							{isCatering ? <Lock strokeWidth={2} width={40} height={40} color={branding.primary_color} /> : <Check strokeWidth={2} width={40} height={40} color={branding.primary_color} />}
						</div>
						<h1 className="mb-3 text-2xl font-extrabold">
							{isCatering ? "You're all set!" : "Thank you!"}
						</h1>
						<p className="mb-6 text-sm leading-relaxed opacity-75">
							{isCatering
								? "Your card has been saved securely. You won't be charged until a staff member confirms your catering order."
								: "We've received your payment."}
						</p>
						{!isCatering && amount && (
							<div
								style={amountStyle}
								className="mx-auto mb-6 w-fit rounded-xl px-10 py-4 text-3xl font-extrabold tabular-nums"
							>
								${(parseFloat(amount) / 100).toFixed(2)}
							</div>
						)}
						<p className="mb-8 text-xs leading-relaxed opacity-50">
							{isCatering
								? "We'll be in touch to confirm the details of your order."
								: "Your order is being prepared. We'll see you soon."}
						</p>
						<Link href={isCatering ? "/" : "/menu"} style={btnStyle} className="inline-block rounded-xl px-6 py-3 text-sm font-bold">
							{isCatering ? "Back to home" : "Back to menu"}
						</Link>
					</>
				) : (
					<>
						<div className="mb-4 text-4xl">✕</div>
						<h1 className="mb-3 text-2xl font-extrabold">Payment failed</h1>
						<p className="mb-8 text-sm leading-relaxed opacity-70">
							Unfortunately your payment didn't go through. No charge was made.
						</p>
						<Link href="/payment" style={btnStyle} className="inline-block rounded-xl px-6 py-3 text-sm font-bold">
							Try again
						</Link>
					</>
				)}
			</div>
		</div>
	);
}

export function PaymentProcessedPage() {
	return (
		<Suspense fallback={null}>
			<PaymentProcessedContent />
		</Suspense>
	);
}
