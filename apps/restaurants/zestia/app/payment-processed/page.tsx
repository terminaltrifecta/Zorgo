"use client";

import Link from "next/link";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

function PaymentProcessedContent() {
	const searchParams = useSearchParams();
	const amount = searchParams.get("amount");
	const redirectStatus = searchParams.get("redirect_status");

	if (!redirectStatus) {
		return (
			<div className="rounded-[2rem] border border-stone-200 bg-white px-8 py-12 text-center shadow-sm">
				<h1 className="text-3xl font-extrabold text-zestia-red-500">
					Something went wrong
				</h1>
				<p className="mt-4 text-stone-600">
					We couldn&apos;t confirm your payment.
				</p>
				<Link
					href="/payment"
					className="mt-8 inline-block rounded-full bg-zestia-red-500 px-6 py-3 font-black uppercase tracking-wide text-white transition hover:bg-zestia-red-600">
					Try again
				</Link>
			</div>
		);
	}

	const succeeded = redirectStatus === "succeeded";

	return (
		<div className="rounded-[2rem] border border-stone-200 bg-white px-8 py-12 text-center shadow-sm">
			<h1 className="text-3xl font-extrabold text-zestia-red-500 md:text-4xl">
				{succeeded ? "Thank you!" : "Payment failed"}
			</h1>
			<p className="mt-4 text-stone-600">
				{succeeded
					? "We have received your payment."
					: "Unfortunately, your payment was not successful."}
			</p>
			{succeeded && (
				<p className="mt-6 text-4xl font-extrabold text-stone-800">
					${(parseFloat(amount ?? "0") / 100).toFixed(2)}
				</p>
			)}
			<Link
				href={succeeded ? "/menu" : "/payment"}
				className="mt-8 inline-block rounded-full bg-zestia-red-500 px-6 py-3 font-black uppercase tracking-wide text-white transition hover:bg-zestia-red-600">
				{succeeded ? "Back to menu" : "Try again"}
			</Link>
		</div>
	);
}

export default function PaymentProcessedPage() {
	return (
		<main className="min-h-screen bg-stone-50 px-6 py-12">
			<div className="mx-auto max-w-3xl">
				<Suspense fallback={<p className="text-stone-600">Loading...</p>}>
					<PaymentProcessedContent />
				</Suspense>
			</div>
		</main>
	);
}
