"use client";
import React from "react";
import { useRouter } from "next/navigation";

export default function WaitStatePage() {
	const router = useRouter();

	return (
		<div className="min-h-[calc(100vh-4.2rem)] px-4 py-12 sm:py-16">
			<div className="mx-auto w-full max-w-2xl">
				<div className="rounded-2xl border border-faintWhite bg-primaryBg/80 p-6 shadow-lg sm:p-10">
					<div className="flex flex-col gap-3">
						<p
							className="text-4xl font-semibold tracking-tight sm:text-5xl"
							style={{ textShadow: "0 0 100px rgba(255,255,255,0.35)" }}
						>
							Hang in there 🎁
						</p>
						<p className="text-base text-white/60 sm:text-lg">
							Don&apos;t worry, we received your information. Once it&apos;s
							processed, one of our representatives will get back to you as soon
							as possible.
						</p>
					</div>

					<div className="my-8 h-px w-full bg-faintWhite" />

					<button
						type="button"
						className="w-full justify-center rounded-full bg-white px-6 py-3 font-semibold text-primaryBg shadow-lg transition-all hover:translate-y-[-1px] hover:opacity-90"
						onClick={() => router.push("/")}
					>
						Go Back to Home
					</button>
				</div>
			</div>
		</div>
	);
}
