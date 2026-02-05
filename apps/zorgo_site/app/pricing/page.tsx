"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type BillingMode = "monthly" | "annual";

const tiers = [
	{
		name: "Operator",
		baseMonthly: 100,
		locationMonthly: 50,
		accent: "bg-violet-400",
		description: "Mom & Pop / Dine-in",
		features: ["POS System", "Owner Portal"],
	},
	{
		name: "Digital",
		baseMonthly: 150,
		locationMonthly: 50,
		accent: "bg-cyan-400",
		description: "Takeout / Delivery Heavy",
		features: [
			"POS System",
			"Owner Portal",
			"Custom Website",
			"1 Kiosk License",
			"Basic ML Upsells",
		],
	},
	{
		name: "Autopilot",
		baseMonthly: 200,
		locationMonthly: 50,
		accent: "bg-fuchsia-400",
		description: "QSR / High Volume",
		features: [
			"POS System",
			"Owner Portal",
			"Custom Website",
			"1 Kiosk License",
			"Advanced ML Upsells",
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
		<div className="min-h-screen bg-gradient-to-b from-background via-background to-muted/30">
			<header className="bg-card/70 backdrop-blur-sm">
				<div className="p-6 space-y-1">
					<div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs text-muted-foreground">
						Pricing
					</div>
					<h1 className="text-3xl font-bold text-gray-900">Tier + Trim</h1>
					<p className="text-sm text-muted-foreground">
						Premium plans that scale with locations and volume.
					</p>
				</div>
			</header>

			<main className="p-6">
				<div className="mx-auto max-w-5xl space-y-6">
					<div
						id="pricing-selector"
						className="bg-card/70 rounded-2xl p-6 space-y-6 shadow-sm"
					>
						<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
							<div>
								<p className="text-lg font-semibold text-gray-900">Billing</p>
								<p className="text-sm text-muted-foreground">
									Save 15% when you pay annually.
								</p>
							</div>
							<div className="flex items-center gap-2">
								<Button
									variant={billing === "monthly" ? "zirple" : "outline"}
									size="sm"
									onClick={() => setBilling("monthly")}
								>
									Monthly
								</Button>
								<Button
									variant={billing === "annual" ? "zirple" : "outline"}
									size="sm"
									onClick={() => setBilling("annual")}
								>
									Annual
								</Button>
							</div>
						</div>

						<div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
							<div className="rounded-xl p-5 space-y-3 bg-background/60">
								<div className="flex items-center justify-between">
									<p className="text-sm text-muted-foreground">Locations</p>
									<span className="text-sm font-semibold text-gray-900">
										{locations}
									</span>
								</div>
								<input
									type="range"
									min={1}
									max={10}
									value={locations}
									onChange={(event) => setLocations(Number(event.target.value))}
									className="w-full accent-zirple-300"
								/>
								<p className="text-xs text-muted-foreground">
									Each additional location adds $50/mo.
								</p>
								<p className="text-xs text-muted-foreground">
									10+ locations?{" "}
									<Link href="/contact" className="underline underline-offset-2">
										Let’s talk
									</Link>
									.
								</p>
							</div>

							<div className="flex flex-col justify-between rounded-xl p-5 bg-background/60">
								<div>
									<p className="text-sm text-muted-foreground">Billing summary</p>
									<p className="mt-2 text-base font-semibold text-gray-900">
										{billing === "annual"
											? "Annual billing (15% off)"
											: "Monthly billing"}
									</p>
									<p className="mt-1 text-xs text-muted-foreground">
										Prices update in each plan below.
									</p>
								</div>
								<Button asChild variant="zirple" className="mt-6 w-fit">
									<Link href="/contact">Start a conversation</Link>
								</Button>
							</div>
						</div>
					</div>

					<div className="bg-card/70 rounded-2xl p-6 space-y-6 shadow-sm">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold text-gray-900">
								The Tiers (Monthly Subscriptions)
							</h2>
							<p className="text-sm text-muted-foreground">
								Bundles that simplify the base + module math into clear
								upgrades.
							</p>
						</div>
						<div className="grid gap-4 md:grid-cols-3">
						{tiers.map((tier) => (
							<div
								key={tier.name}
								className={`flex h-full flex-col rounded-2xl p-6 shadow-sm transition ${
									tier.name === "Autopilot"
										? "bg-background/80 shadow-[0_14px_34px_rgba(153,67,233,0.16)]"
										: "bg-background/60"
								}`}
							>
								<p className="text-xs font-semibold tracking-[0.3em] text-muted-foreground">
									TIER {tier.name === "Operator" ? "1" : tier.name === "Digital" ? "2" : "3"}
								</p>
								<p className="mt-1 text-sm font-semibold text-gray-900">
									{tier.name}
								</p>
								<div className="mt-4 flex items-baseline gap-2">
									<span className="text-3xl font-semibold text-gray-900">
										${getTierPrice(tier.baseMonthly, tier.locationMonthly)}
									</span>
									<span className="text-sm text-muted-foreground">
										{billing === "annual" ? "/mo billed yearly" : "/mo"}
									</span>
								</div>
								<p className="mt-2 text-xs text-muted-foreground">
									+$50 per additional location
								</p>
								<h3 className="mt-3 text-lg font-semibold text-gray-900">
									{tier.description}
								</h3>
								<ul className="mt-6 space-y-3 text-sm text-muted-foreground">
									{tier.features.map((feature) => (
										<li key={feature} className="flex items-start gap-2">
											<span className="mt-1 h-2 w-2 rounded-full bg-zirple-300" />
											<span>{feature}</span>
										</li>
									))}
								</ul>
							</div>
						))}
						</div>
					</div>

					<div className="bg-card/70 rounded-2xl p-6 space-y-6 shadow-sm">
						<div className="space-y-1">
							<h2 className="text-lg font-semibold text-gray-900">
								The Trims (Hardware & Volume Add-ons)
							</h2>
							<p className="text-sm text-muted-foreground">
								Scale revenue within a single client.
							</p>
						</div>
						<div>
							<div className="rounded-xl p-5 space-y-2 bg-background/60">
								<p className="text-sm font-semibold text-gray-900">
									Extra Kiosk License
								</p>
								<p className="text-2xl font-semibold text-gray-900">$50/mo</p>
								<p className="text-sm text-muted-foreground">
									Per additional screen. Example: 3 kiosks = Tier 3 ($250) + 2
									add-ons ($100) = $350/mo total.
								</p>
							</div>
						</div>
					</div>

					<div className="bg-card/70 rounded-2xl p-6 shadow-sm">
						<p className="text-sm text-muted-foreground">
							Transaction fees stay lower than third-party delivery platforms —
							designed to be cheaper than a cashier’s wages.
						</p>
					</div>

					<div className="flex justify-center pt-2">
						<Button asChild variant="zirple" size="xl" className="px-12">
							<Link href="/contact">Let’s talk pricing</Link>
						</Button>
					</div>

				</div>
			</main>
		</div>
	);
}
