"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function PaymentSuccessContent() {
	const searchParams = useSearchParams();
	const amount = searchParams.get("amount");
	const redirect_status = searchParams.get("redirect_status");

	if (!redirect_status) {
		return (
			<div className="rounded-xl border border-[#d8c2a5]/25 bg-[#262524] px-6 py-10 text-center">
				<p className="text-lg text-fronteraWhite/85">
					Uh-oh, something went wrong. Please try again.
				</p>
				<Link
					href="/menu"
					className="mt-6 inline-block font-semibold text-fronteraRed-400 underline underline-offset-2 hover:text-fronteraRed-300"
				>
					Back to menu
				</Link>
			</div>
		);
	}

	const succeeded = redirect_status === "succeeded";

	return (
		<div className="rounded-xl border border-[#d8c2a5]/25 bg-[#262524] px-6 py-12 text-left md:text-center">
			{succeeded ? (
				<>
					<h1 className="font-[family-name:var(--font-body),cursive] text-3xl font-bold text-fronteraRed-400 md:text-4xl">
						Thank you!
					</h1>
					<p className="mt-4 text-lg text-fronteraWhite/90">
						We have received your payment of
					</p>
					<p className="mt-6 inline-block rounded-lg border border-[#d8c2a5]/30 bg-fronteraBlack px-8 py-4 font-semibold tabular-nums text-3xl text-fronteraWhite md:text-4xl">
						${(parseFloat(amount ?? "0") / 100).toFixed(2)}
					</p>
					<p className="mt-8 text-fronteraWhite/75">
						We&apos;ll see you at the grill. Questions? Call the number in our footer.
					</p>
				</>
			) : (
				<>
					<h1 className="font-[family-name:var(--font-body),cursive] text-3xl font-bold text-fronteraRed-400 md:text-4xl">
						Payment did not go through
					</h1>
					<p className="mt-4 text-lg text-fronteraWhite/85">
						Unfortunately, your payment was not successful.
					</p>
					<Link
						href="/payment"
						className="mt-8 inline-block rounded-lg bg-fronteraRed-400 px-6 py-3 font-semibold text-fronteraWhite transition hover:bg-fronteraRed-500"
					>
						Try again
					</Link>
				</>
			)}
		</div>
	);
}

export default function PaymentSuccess() {
	return (
		<div className="min-h-screen bg-fronteraBlack font-[family-name:var(--font-body),cursive] text-fronteraWhite">
			<div className="content-container py-12">
				<Suspense
					fallback={
						<p className="text-fronteraWhite/80">Loading…</p>
					}>
					<PaymentSuccessContent />
				</Suspense>
			</div>
		</div>
	);
}
