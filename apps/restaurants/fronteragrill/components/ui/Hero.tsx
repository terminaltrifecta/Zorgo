"use client";
import Image from "next/image";
import Button from "./Button";

export default function Hero() {
	return (
		<div className="relative pb-28 md:pb-40">
			<div className="relative w-full overflow-hidden rounded-lg md:rounded-xl">
				<Image
					src="/static/assets/BurgerWithDrink.jpeg"
					alt="Frontera Grill"
					width={1920}
					height={1080}
					className="block h-[30rem] w-full object-cover md:h-[42rem]"
				/>
				<div className="absolute inset-0 bg-gradient-to-t from-fronteraBlack via-fronteraBlack/25 to-transparent" />
			</div>
			<div className="absolute inset-x-0 bottom-0 z-20 translate-y-1/3 px-1 sm:px-0">
				<div className="mx-auto w-full max-w-[min(100%,var(--content-max-width))]">
					<div className="max-w-sm rotate-[-2deg] space-y-4 border border-[#dcc7a7] bg-fronteraWhite px-5 py-5 text-fronteraBlack shadow-[0_14px_30px_rgba(0,0,0,0.35)] md:px-6">
						<p className="text-xs font-semibold uppercase tracking-[0.24em] text-fronteraRed-500">
							Fresh Off The Griddle
						</p>
						<p className="text-base leading-7 text-fronteraBlack">
							Tacos, burritos, and diner favorites written up like tonight&apos;s
							specials.
						</p>
						<Button url="/menu" text="View Menu" />
					</div>
				</div>
			</div>
		</div>
	);
}
