"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { menuItemNameToSlug } from "@zorgo";
import { type Component, type MenuItem, useMenu } from "@zorgo-website-core";
import FAQAccordion from "../components/ui/FAQ";
import Hero from "../components/ui/Hero";

import Announcements from "../components/ui/Announcements";

const AnnouncementsDummyData = [
	{
		title: "Free $10 Gift Card!*",
		description: `Become one of our first 100 followers on Instagram, mention us in a post about how wonderful your visit was, and use tag #grossepointe and stop in to show us. You'll recieve a free $10 Gift Card to use at Frontera Grill! 
		
		*Honoring of this promotion is at the discretion of the staff at Frontera Grill.`,
		timePosted: new Date("2026-04-10T12:00:00Z"),
		link: "https://www.instagram.com/eatatfronteragrill/",
	},
	{
		title: "To-go margaritas now available!",
		description: `Can't stay for a while? Come pick up a margarita to go! Now available at all locations.`,
		timePosted: new Date("2026-04-08T12:00:00Z"),
	},
];

const featuredCandidates = [
	{
		item_id: 30,
		rotation: "rotate-[-2deg]",
		accent: "text-fronteraRed-400",
	},
	{
		item_id: 31,
		rotation: "rotate-[1.5deg]",
		accent: "text-fronteraGreen-400",
	},
	{
		item_id: 42,
		rotation: "rotate-[-1deg]",
		accent: "text-fronteraRed-400",
	},
];

const featuredFallbackImages = [
	"/static/assets/AsadaFries.jpeg",
	"/static/assets/TresLeches.jpg",
	"/static/assets/IMG_0117.jpg",
] as const;

function FeaturedItemsSection() {
	const menuItems = useMenu().items as MenuItem[];

	const menuVariants = menuItems.flatMap((item) =>
		item.variants.map((variant) => ({
			item,
			variant,
		})),
	);

	const featuredFromCandidates = featuredCandidates
		.map((candidate) => {
			const match = menuVariants.find(
				({ variant }) => variant.item_id === candidate.item_id,
			);

			if (!match) {
				return null;
			}

			return {
				...match,
				rotation: candidate.rotation,
				accent: candidate.accent,
			};
		})
		.filter(Boolean) as Array<{
			item: MenuItem;
			variant: MenuItem["variants"][number];
			imagePath: string;
			rotation: string;
			accent: string;
		}>;

	const fallbackFeatured = menuVariants
		.filter(
			({ variant }) =>
				!featuredFromCandidates.some(
					(featured) => featured.variant.item_id === variant.item_id,
				),
		)
		.slice(0, Math.max(0, 3 - featuredFromCandidates.length))
		.map((entry, index) => ({
			...entry,
			imagePath:
				featuredFallbackImages[index % featuredFallbackImages.length] ??
				featuredFallbackImages[0],
			rotation: index % 2 === 0 ? "rotate-[-1.5deg]" : "rotate-[1deg]",
			accent: index % 2 === 0 ? "text-fronteraRed-400" : "text-fronteraGreen-400",
		}));

	const featuredItems = [...featuredFromCandidates, ...fallbackFeatured].slice(
		0,
		3,
	);

	if (featuredItems.length === 0) {
		return null;
	}

	return (
		<div className="grid gap-6 md:grid-cols-3">
			{featuredItems.map(({ item, variant, imagePath, rotation, accent }) => (
				<Link
					key={variant.item_id}
					href={`/menu/${menuItemNameToSlug(item.name)}`}
					className={`group relative block ${rotation} pt-6 text-fronteraBlack no-underline transition-transform duration-200 hover:-translate-y-2 hover:rotate-0`}
				>
					<span className="absolute left-1/2 top-0 z-20 h-8 w-8 -translate-x-1/2 rounded-full border border-[#b99457] bg-[radial-gradient(circle_at_30%_30%,#fff5cf_0%,#c79b55_45%,#80551f_100%)] shadow-[0_4px_10px_rgba(0,0,0,0.4)]" />

					<article className="relative h-full overflow-hidden border border-[#d8c2a5] bg-[linear-gradient(180deg,#f8eedf_0%,#f0e0ca_100%)] shadow-[0_16px_36px_rgba(0,0,0,0.38)]">
						<div className="absolute inset-x-0 top-0 h-5 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.3)_0_14px,rgba(133,88,42,0.16)_14px_28px)] opacity-70" />

						<div className="relative h-52 overflow-hidden border-b border-[#d8c2a5] bg-fronteraBlack/5">
							<div className="relative h-full w-full bg-black">
								<Image
									src={imagePath}
									alt={variant.name}
									fill
									className="object-cover opacity-75 transition-transform duration-300 group-hover:scale-[1.04]"
									draggable={false}
								/>
							</div>

							<div className="absolute inset-0 bg-gradient-to-t from-[rgba(29,29,30,0.68)] via-transparent to-transparent" />
							<div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-4 text-fronteraWhite">
								<div>
									<h2 className="mt-2 text-lg leading-loose text-fronteraWhite">
										{variant.name}
									</h2>
								</div>
								<p className="font-brand text-lg font-semibold tracking-[0.12em] text-fronteraWhite">
									${(variant.price / 100).toFixed(2)}
								</p>
							</div>
						</div>

						<div className="space-y-4 px-5 py-5">
							<p className="line-clamp-3 text-base leading-7 text-fronteraBlack">
								{variant.components?.length
									? variant.components
											.map((component: Component) => component.name)
											.join(", ")
									: "Fresh from the kitchen and ready to order."}
							</p>
							<div className="flex items-center justify-between border-t border-dashed border-fronteraBlack/20 pt-4 font-brand text-xs uppercase tracking-[0.26em]">
								<span className="text-fronteraBlack/55">See full menu</span>
							</div>
						</div>
					</article>
				</Link>
			))}
		</div>
	);
}

/** Amigos-style capped column: ~80% width on md+, same max as content tokens. */
function HomeCapped({ children }: { children: ReactNode }) {
	return (
		<div className="mx-auto w-full max-w-[1200px] px-[var(--page-gutter)] md:w-[80%] md:max-w-[min(80vw,1200px)]">
			{children}
		</div>
	);
}

export default function Home() {
	return (
		<div className="min-h-screen bg-fronteraBlack">
			<HomeCapped>
				<section className="pt-4 md:pt-6">
					<Hero />
				</section>

				<section className="space-y-8 pb-10 pt-24 md:pt-32">
					<h1 className="text-2xl font-[800] leading-loose text-fronteraRed-400">
						Bienvenido to our diner!
					</h1>

					<p className="text-2xl">
						Welcome to our homey diner! Seated is Grosse Pointe Park, We&apos;re a
						family-owned and operated diner offering a range of Mexican dishes.
						Whether you&apos;re looking you&apos;re looking for breakfast near me, or
						margaritas, we&apos;ve got you covered. Take a look at our menu and order
						online with no sign up required! Terms apply.
					</p>
				</section>

				<section className="space-y-8 py-10">
					<h1 className="text-2xl font-[800] leading-loose text-fronteraGreen-400">
						Featured Items
					</h1>

					<FeaturedItemsSection />
				</section>

				<section className="space-y-8 py-10">
					<h1 className="text-2xl font-[800] leading-loose text-fronteraRed-400">
						Announcements
					</h1>

					<Announcements announcements={AnnouncementsDummyData} />
				</section>

				<section className="space-y-8 py-10">
					<div className="overflow-hidden rounded-lg md:rounded-xl">
						<Image
							src="/static/assets/bar.jpg"
							alt="Frontera Grill"
							width={1920}
							height={1080}
							className="block h-[20rem] w-full object-cover md:h-[42rem]"
						/>
					</div>

					<h1 className="text-2xl font-[800] leading-loose text-fronteraGreen-400">
						A new kind of experience
					</h1>

					<p className="text-2xl">
						Frontera Grill offers a variety of options to suit everyone&apos;s niche.
						Breakfast for the early birds, Burgers and wing-dings for the
						bar-food-loving-crowd, and a whole lot of treats if you&apos;ve got a sweet
						tooth. Too tired to pay a visit? Try our fountain RedBull to get you
						through the day.
					</p>
				</section>

				<section className="space-y-8 py-10">
					<h1 className="text-2xl font-[800] leading-loose text-fronteraRed-400">
						FAQ
					</h1>

					<FAQAccordion />
				</section>
			</HomeCapped>
		</div>
	);
}
