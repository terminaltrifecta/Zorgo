"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type BillingMode = "monthly" | "annual";

const tiers = [
	{
		name: "Operator",
		tier: 1,
		baseMonthly: 100,
		locationMonthly: 50,
		description: "Mom & Pop / Dine-in",
		features: ["POS System", "Owner Portal", "Custom Website"],
	},
	{
		name: "Digital",
		tier: 2,
		baseMonthly: 150,
		locationMonthly: 60,
		description: "Takeout / Delivery Heavy",
		features: [
			"POS System",
			"Owner Portal",
			"Custom Website",
			"1 Kiosk License",
		],
	},
	{
		name: "Autopilot",
		tier: 3,
		baseMonthly: 200,
		locationMonthly: 75,
		description: "QSR / High Volume",
		features: [
			"POS System",
			"Owner Portal",
			"Custom Website",
			"1 Kiosk License",
			"Advanced AI Upsells",
		],
	},
];

export default function PricingPage() {
	const [billing, setBilling] = useState<BillingMode>("monthly");
	const [locations, setLocations] = useState(1);

	const annualDiscount = 0.85;
	const getTierPrice = (baseMonthly: number, locationMonthly: number) => {
		const monthly =
			baseMonthly + Math.max(0, locations - 1) * locationMonthly;
		return billing === "annual"
			? Math.round(monthly * annualDiscount)
			: monthly;
	};

	return (
		<div className="min-h-screen bg-white">
			<div className="mx-auto w-full max-w-5xl px-6 py-10 md:px-12 md:py-16 space-y-10">

				{/* Hero */}
				<div className="space-y-3">
					<h1 className="text-4xl md:text-5xl font-bold text-fontColor leading-tight">
						Find the Plan for{" "}
						<span className="text-zirple-200">You.</span>
					</h1>
					<p className="text-fontColor/60 text-base max-w-lg leading-relaxed">
						Our transaction fees stay lower than third-party delivery platforms,
						designed to be cheaper than a cashier's wages.
					</p>
				</div>

				{/* Location selector */}
				<div className="space-y-3">
					<p className="text-sm font-semibold text-fontColor">
						Number of locations
					</p>
					<div className="flex gap-0 rounded-lg overflow-hidden border border-fontColor/15 w-fit">
						{Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
							<button
								key={n}
								type="button"
								onClick={() => setLocations(n)}
								className={`w-11 h-11 text-sm font-semibold transition-colors ${
									locations === n
										? "bg-zirple-200 text-white"
										: "bg-white text-fontColor/70 hover:bg-fontColor/5"
								} ${n < 10 ? "border-r border-fontColor/15" : ""}`}
							>
								{n}
							</button>
						))}
					</div>
					<p className="text-xs text-fontColor/50">
						We'll adjust the prices below based on this.
						<br />
						More than 10?{" "}
						<Link
							href="/contact"
							className="underline underline-offset-2 text-fontColor/60 hover:text-zirple-200 transition-colors"
						>
							Let's talk
						</Link>
						.
					</p>
				</div>

				{/* Divider */}
				<hr className="border-fontColor/10" />

				{/* Billing toggle */}
				<div className="flex items-center gap-3">
					<p className="text-sm text-fontColor">Showing prices for</p>
					<div className="flex rounded-full bg-fontColor/5 p-0.5">
						<button
							type="button"
							onClick={() => setBilling("monthly")}
							className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
								billing === "monthly"
									? "bg-zirple-200 text-white"
									: "text-fontColor/60 hover:text-fontColor"
							}`}
						>
							Monthly
						</button>
						<button
							type="button"
							onClick={() => setBilling("annual")}
							className={`px-4 py-1.5 text-xs font-semibold rounded-full transition-colors ${
								billing === "annual"
									? "bg-zirple-200 text-white"
									: "text-fontColor/60 hover:text-fontColor"
							}`}
						>
							Annual
						</button>
					</div>
				</div>

				{/* Tier cards */}
				<div className="grid gap-4 md:grid-cols-3">
					{tiers.map((tier) => (
						<div
							key={tier.name}
							className="flex flex-col rounded-xl bg-fontColor/[0.04] p-6 space-y-4"
						>
							<p className="text-xs font-semibold tracking-widest text-fontColor/50">
								Tier {tier.tier}
							</p>
							<div>
								<span className="text-4xl font-bold text-fontColor/80">
									${getTierPrice(tier.baseMonthly, tier.locationMonthly)}
								</span>
							</div>
							<p className="text-xs text-fontColor/40">
								+${tier.locationMonthly} per additional location
							</p>
							<p className="text-base font-bold text-fontColor">
								{tier.description}
							</p>
							<ul className="space-y-2.5 pt-1">
								{tier.features.map((feature) => (
									<li key={feature} className="flex items-center gap-2 text-sm text-fontColor/60">
										<span className="h-2 w-2 rounded-full bg-zirple-200 shrink-0" />
										<span>{feature}</span>
									</li>
								))}
							</ul>
						</div>
					))}
				</div>

				{/* CTA */}
				<div className="flex justify-center pt-4">
					<Button asChild variant="zirple" size="xl" className="px-14 py-3 rounded-lg shadow-lg">
						<Link href="/contact">Let's talk pricing</Link>
					</Button>
				</div>

			</div>
		</div>
	);
}
