"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";

type BillingMode = "monthly" | "annual";

const tiers = [
	{
		name: "Starter",
		baseMonthly: 119,
		locationMonthly: 39,
		accent: "bg-violet-400",
		description: "Best for single-location restaurants getting started.",
		features: ["POS + Kiosk", "Basic analytics", "Email support", "Menu sync"],
	},
	{
		name: "Growth",
		baseMonthly: 179,
		locationMonthly: 59,
		accent: "bg-cyan-400",
		description: "Built for multi-location teams that move fast.",
		features: [
			"All Starter features",
			"Kitchen Display",
			"Advanced reporting",
			"Priority support",
		],
	},
	{
		name: "Franchise",
		baseMonthly: 279,
		locationMonthly: 79,
		accent: "bg-fuchsia-400",
		description: "Enterprise-grade control for large operators.",
		features: [
			"All Growth features",
			"Role-based access",
			"Custom integrations",
			"Dedicated success lead",
		],
	},
];

export default function PricingPage() {
	const containerRef = useRef<HTMLDivElement | null>(null);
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

	useEffect(() => {
		const node = containerRef.current;
		if (!node) {
			return;
		}

		node.style.setProperty("--mouse-x", "50%");
		node.style.setProperty("--mouse-y", "30%");
		node.style.setProperty("--scroll-shift", "0px");
		node.style.setProperty("--envelop-opacity", "0");

		const handleScroll = () => {
			const progress = Math.min(1, window.scrollY / 560);
			node.style.setProperty("--scroll-shift", `${progress * 140}px`);
			node.style.setProperty("--envelop-opacity", `${Math.min(1, progress + 0.2)}`);
		};

		handleScroll();
		window.addEventListener("scroll", handleScroll, { passive: true });
		return () => window.removeEventListener("scroll", handleScroll);
	}, []);

	const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
		const node = containerRef.current;
		if (!node) {
			return;
		}
		const rect = node.getBoundingClientRect();
		const x = ((event.clientX - rect.left) / rect.width) * 100;
		const y = ((event.clientY - rect.top) / rect.height) * 100;
		node.style.setProperty("--mouse-x", `${x.toFixed(2)}%`);
		node.style.setProperty("--mouse-y", `${y.toFixed(2)}%`);
	};

	const handleMouseLeave = () => {
		const node = containerRef.current;
		if (!node) {
			return;
		}
		node.style.setProperty("--mouse-x", "50%");
		node.style.setProperty("--mouse-y", "30%");
	};

	return (
		<div
			ref={containerRef}
			onMouseMove={handleMouseMove}
			onMouseLeave={handleMouseLeave}
			className="relative overflow-hidden bg-white text-white"
		>
			<div className="pointer-events-none absolute inset-0">
				<div
					className="absolute inset-0 opacity-95"
					style={{
						backgroundImage: `
              radial-gradient(900px circle at 8% 0%, rgba(149,95,255,0.5), transparent 58%),
              radial-gradient(1000px circle at 92% 18%, rgba(147,197,253,0.38), transparent 58%),
              radial-gradient(900px circle at 45% 85%, rgba(109,40,217,0.55), transparent 72%),
              linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(244,236,255,0.98) 14%, rgba(205,182,255,0.8) 30%, rgba(152,104,231,0.82) 48%, rgba(118,74,205,0.82) 62%, rgba(98,56,182,0.78) 74%, rgba(200,205,232,0.9) 90%, rgba(249,250,251,1) 100%)
            `,
					}}
				/>
				<div
					className="absolute inset-0 opacity-35"
					style={{
						backgroundImage:
							"radial-gradient(rgba(120,86,200,0.2) 1px, transparent 1px)",
						backgroundSize: "30px 30px",
					}}
				/>
				<div
					className="absolute inset-0 opacity-70 mix-blend-screen"
					style={{
						backgroundImage:
							"radial-gradient(620px at var(--mouse-x) var(--mouse-y), rgba(255,255,255,0.7), transparent 70%)",
					}}
				/>
				<div
					className="absolute inset-0 opacity-80"
					style={{
						backgroundImage:
							"radial-gradient(1200px circle at 50% calc(115% - var(--scroll-shift)), rgba(96,38,184,0.95), transparent 65%)",
						opacity: "var(--envelop-opacity)",
					}}
				/>
			</div>

			<section className="relative px-6 pt-28 md:pt-32 lg:pt-36">
				<div className="mx-auto flex max-w-4xl flex-col items-center text-center">
					<p className="text-xs uppercase tracking-[0.4em] text-slate-500">
						Pricing
					</p>
					<h1 className="mt-5 text-4xl font-semibold leading-tight md:text-5xl lg:text-6xl text-slate-900">
						Experience the Future of Restaurant Technology.
						<br />
						Priced for Your Success.
					</h1>
					<p className="mt-6 max-w-2xl text-base text-slate-600 md:text-lg">
						Choose a plan that fits your restaurant, from a single location
						to a franchise empire.
					</p>
					<Link
						href="#pricing-selector"
						className="mt-8 inline-flex items-center justify-center rounded-full bg-[#6d28d9] px-8 py-3 text-sm font-semibold text-white shadow-[0_0_40px_rgba(109,40,217,0.35)] transition duration-500 hover:scale-[1.03] hover:bg-[#7c3aed]"
					>
						View Pricing Plans
					</Link>
				</div>

				<div className="mt-24 flex justify-center">
					<div
						id="pricing-selector"
						className="w-full max-w-3xl rounded-3xl border border-white/40 bg-white/45 p-6 shadow-[0_30px_120px_rgba(120,68,219,0.35)] backdrop-blur-3xl ring-1 ring-white/30 transition duration-700 hover:-translate-y-1"
					>
						<div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
							<div>
								<p className="text-lg font-semibold text-slate-900">
									Pricing Selector
								</p>
								<p className="text-sm text-slate-500">
									Adjust your billing cycle and number of locations.
								</p>
							</div>
							<div className="flex items-center gap-3">
								<span className="text-xs text-slate-500">Save 15% annually</span>
								<div className="relative h-10 w-56 rounded-full bg-white/70 p-1 shadow-[inset_0_0_10px_rgba(109,40,217,0.15)] backdrop-blur-xl">
									<div
										className={`absolute top-1 h-8 w-28 rounded-full bg-[#6d28d9] shadow-[0_10px_28px_rgba(109,40,217,0.35)] transition-all duration-500 ${
											billing === "annual" ? "translate-x-[100%]" : "translate-x-0"
										}`}
									/>
									<button
										type="button"
										onClick={() => setBilling("monthly")}
										className={`relative z-10 w-1/2 text-xs font-semibold ${
											billing === "monthly" ? "text-white" : "text-slate-600"
										}`}
									>
										Monthly
									</button>
									<button
										type="button"
										onClick={() => setBilling("annual")}
										className={`relative z-10 w-1/2 text-xs font-semibold ${
											billing === "annual" ? "text-white" : "text-slate-600"
										}`}
									>
										Annual
									</button>
								</div>
							</div>
						</div>

						<div className="mt-6 grid gap-6 md:grid-cols-[1.2fr_1fr]">
							<div className="rounded-2xl border border-white/40 bg-white/35 p-5 backdrop-blur-2xl ring-1 ring-white/30">
								<div className="flex items-center justify-between">
									<p className="text-sm text-slate-500">Locations</p>
									<span className="text-sm font-semibold text-slate-900">
										{locations}
									</span>
								</div>
								<input
									type="range"
									min={1}
									max={12}
									value={locations}
									onChange={(event) => setLocations(Number(event.target.value))}
									className="mt-4 w-full accent-violet-500 appearance-none rounded-full bg-white/40 shadow-[inset_0_0_12px_rgba(109,40,217,0.25)] backdrop-blur-md"
								/>
								<p className="mt-2 text-xs text-slate-500">
									Scale seamlessly as you grow.
								</p>
							</div>

							<div className="flex flex-col justify-between rounded-2xl border border-white/40 bg-white/35 p-5 backdrop-blur-2xl ring-1 ring-white/30">
								<div>
									<p className="text-sm text-slate-500">Billing summary</p>
									<p className="mt-2 text-base font-semibold text-slate-900">
										{billing === "annual"
											? "Annual billing (15% off)"
											: "Monthly billing"}
									</p>
									<p className="mt-1 text-xs text-slate-500">
										Prices update in each plan below.
									</p>
								</div>
								<Link
									href="/contact"
									className="mt-6 inline-flex items-center justify-center rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white transition duration-500 hover:-translate-y-0.5 hover:bg-slate-800"
								>
									Start a conversation
								</Link>
							</div>
						</div>
					</div>
				</div>
			</section>

			<section className="relative mx-auto mt-12 grid max-w-6xl gap-8 px-6 pb-44 md:grid-cols-3">
				{tiers.map((tier) => (
					<div
						key={tier.name}
						className="flex h-full flex-col rounded-3xl border border-white/35 bg-white/40 p-6 text-slate-900 shadow-[0_20px_60px_rgba(24,8,46,0.35)] backdrop-blur-3xl ring-1 ring-white/25 transition duration-700 hover:-translate-y-2 hover:border-white/50"
					>
						<p className="text-sm font-semibold tracking-[0.28em] text-slate-900">
							{tier.name.toUpperCase()}
						</p>
						<div className="mt-4 flex items-baseline gap-2">
							<span className="text-3xl font-semibold text-slate-900">
								${getTierPrice(tier.baseMonthly, tier.locationMonthly)}
							</span>
							<span className="text-sm text-slate-600">
								{billing === "annual" ? "/mo billed yearly" : "/mo"}
							</span>
						</div>
						<h3 className="mt-3 text-xl font-semibold text-slate-900">
							{tier.description}
						</h3>
						<ul className="mt-6 space-y-3 text-sm text-slate-700">
							{tier.features.map((feature) => (
								<li key={feature} className="flex items-start gap-2">
									<span className={`mt-1 h-2 w-2 rounded-full ${tier.accent}`} />
									<span>{feature}</span>
								</li>
							))}
						</ul>
						<Link
							href="/contact"
							className="mt-8 inline-flex items-center justify-center rounded-full border border-violet-200 px-4 py-2 text-sm font-semibold text-violet-700 transition duration-500 hover:bg-violet-50"
						>
							Explore {tier.name}
						</Link>
					</div>
				))}
			</section>
			<div
				className="pointer-events-none absolute inset-x-0 bottom-0 h-64"
				style={{
					background:
						"linear-gradient(180deg, rgba(249,250,251,0) 0%, rgba(243,236,255,0.35) 45%, rgba(249,250,251,0.9) 85%, rgba(249,250,251,1) 100%)",
				}}
			/>
		</div>
	);
}
