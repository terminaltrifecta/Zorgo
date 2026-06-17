"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PaymentStore, CartStore } from "@zorgo/universal/store";

function PaymentProcessedContent() {
    const searchParams = useSearchParams();
    const redirectStatus = searchParams?.get("redirect_status");
    const isCatering = searchParams?.get("setup_intent") !== null;
    const amount = searchParams?.get("amount");

    useEffect(() => {
        if (redirectStatus === "succeeded") {
            PaymentStore.getState().reset();
            CartStore.getState().resetOrder();
        }
    }, [redirectStatus]);

    if (!redirectStatus) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-stone-50 px-6 py-12">
                <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white px-8 py-12 text-center shadow-sm">
                    <div className="mb-4 text-4xl">⚠</div>
                    <h1 className="mb-3 text-2xl font-extrabold text-stone-800">Something went wrong</h1>
                    <p className="mb-8 text-sm text-stone-500">We couldn't confirm your payment status.</p>
                    <Link
                        href="/payment"
                        className="inline-block rounded-xl bg-zestia-red-500 px-6 py-3 text-sm font-bold text-white hover:bg-zestia-red-600"
                    >
                        Try again
                    </Link>
                </div>
            </div>
        );
    }

    const succeeded = redirectStatus === "succeeded";

    return (
        <div className="flex min-h-screen items-center justify-center bg-stone-50 px-6 py-12">
            <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white px-8 py-12 text-center shadow-sm">
                {succeeded ? (
                    <>
                        <div className="mb-4 text-5xl">{isCatering ? "🔒" : "✓"}</div>
                        <h1 className="mb-3 text-2xl font-extrabold text-stone-800">
                            {isCatering ? "You're all set!" : "Thank you!"}
                        </h1>
                        <p className="mb-6 text-sm leading-relaxed text-stone-500">
                            {isCatering
                                ? "Your card has been saved securely. You won't be charged until a staff member confirms your catering order."
                                : "We've received your payment and your order is being prepared."}
                        </p>
                        {!isCatering && amount && (
                            <div className="mx-auto mb-6 w-fit rounded-xl border border-stone-100 bg-stone-50 px-10 py-4 text-3xl font-extrabold tabular-nums text-stone-800">
                                ${(parseFloat(amount) / 100).toFixed(2)}
                            </div>
                        )}
                        <p className="mb-8 text-xs leading-relaxed text-stone-400">
                            {isCatering
                                ? "We'll be in touch to confirm the details of your order."
                                : "We'll see you soon!"}
                        </p>
                        <Link
                            href={isCatering ? "/" : "/menu"}
                            className="inline-block rounded-xl bg-zestia-red-500 px-6 py-3 text-sm font-bold text-white hover:bg-zestia-red-600"
                        >
                            {isCatering ? "Back to home" : "Back to menu"}
                        </Link>
                    </>
                ) : (
                    <>
                        <div className="mb-4 text-4xl">✕</div>
                        <h1 className="mb-3 text-2xl font-extrabold text-stone-800">Payment failed</h1>
                        <p className="mb-8 text-sm leading-relaxed text-stone-500">
                            Your payment didn't go through. No charge was made.
                        </p>
                        <Link
                            href="/payment"
                            className="inline-block rounded-xl bg-zestia-red-500 px-6 py-3 text-sm font-bold text-white hover:bg-zestia-red-600"
                        >
                            Try again
                        </Link>
                    </>
                )}
            </div>
        </div>
    );
}

export default function PaymentProcessedPage() {
    return (
        <PaymentProcessedContent />
    );
}
