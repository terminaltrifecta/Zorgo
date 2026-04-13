import Link from "next/link";

const footerSections = [
	{
		title: "Frontera Grill",
		content: [
			"15318 E Jefferson Ave",
			"Grosse Pointe Park, MI 48230",
			"Near the corner neon and the late-night taco cravings.",
		],
	},
	{
		title: "Open All Week",
		content: [
			"Monday - Thursday: 11AM - 9PM",
			"Friday - Saturday: 11AM - 11PM",
			"Sunday: 10AM - 8PM",
		],
	},
	{
		title: "Call Or Follow",
		content: [
			"(313) 332-0037",
			"hello@fronteragrill.com",
			"Instagram / Facebook / TikTok",
		],
	},
];

export default function Footer() {
	return (
		<footer className="relative overflow-hidden border-t border-fronteraWhite/10 bg-[linear-gradient(180deg,#261a14_0%,#1d1d1e_28%,#120f10_100%)] text-fronteraWhite">
			<div className="absolute inset-0 opacity-20">
				<div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-fronteraRed-400 to-transparent" />
				<div className="absolute -top-16 left-[-8rem] h-48 w-48 rounded-full bg-fronteraRed-500/20 blur-3xl" />
				<div className="absolute bottom-[-6rem] right-[-4rem] h-40 w-40 rounded-full bg-fronteraGreen-500/10 blur-3xl" />
			</div>

			<div className="content-container relative py-14 md:py-16">
				<div className="grid gap-10 border border-[#d8c2a5]/20 bg-fronteraWhite/[0.04] px-6 py-8 shadow-[0_18px_40px_rgba(0,0,0,0.28)] backdrop-blur-sm md:grid-cols-[1.2fr_1fr] md:px-8">

					<div className="grid gap-6 sm:grid-cols-3 md:gap-5">
						{footerSections.map((section, index) => (
							<div
								key={section.title}
								className={`space-y-3  pt-4 sm:border-t-0 sm:pt-0 ${index > 0 ? "md:border-l md:pl-5" : ""
									}`}
							>

								<h3 className="text-xl leading-tight text-fronteraWhite">
									{section.title}
								</h3>
								<div className="space-y-2 text-sm leading-6 text-fronteraWhite/72">
									{section.content.map((line) => (
										<p key={line} className="text-inherit">
											{line}
										</p>
									))}
								</div>
							</div>
						))}
					</div>
				</div>

				<div className="flex flex-col gap-4 border-t border-fronteraWhite/10 pt-6 text-sm text-fronteraWhite/60 md:flex-row md:items-center md:justify-between">
					<p className="text-inherit">
						© {new Date().getFullYear()} Frontera Grill. Fresh off the griddle.
					</p>
					<div className="flex flex-wrap items-center gap-4 font-brand uppercase tracking-[0.18em]">
						<Link
							href="/menu"
							className="text-fronteraWhite/72 no-underline transition-colors hover:text-fronteraRed-300"
						>
							Menu
						</Link>
						<Link
							href="/terms"
							className="text-fronteraWhite/72 no-underline transition-colors hover:text-fronteraRed-300"
						>
							Terms
						</Link>
						<Link
							href="/privacy"
							className="text-fronteraWhite/72 no-underline transition-colors hover:text-fronteraRed-300"
						>
							Privacy
						</Link>
					</div>
				</div>
			</div>
		</footer>
	);
}
